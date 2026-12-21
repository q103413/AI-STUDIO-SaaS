package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/hibiken/asynq"

	"aistudio/backend/adapters"
	"aistudio/backend/models"
	"aistudio/backend/pkg"
	"aistudio/backend/worker"
)

// Server API 服务器
type Server struct {
	registry *adapters.Registry
	hub      *pkg.Hub
	svc      *worker.JobService
	client   *asynq.Client
}

func NewServer(registry *adapters.Registry, hub *pkg.Hub, client *asynq.Client) *Server {
	return &Server{
		registry: registry,
		hub:      hub,
		svc:      worker.NewJobService(),
		client:   client,
	}
}

// Router 构建路由
func (s *Server) Router() *gin.Engine {
	r := gin.Default()

	api := r.Group("/api")
	{
		api.GET("/models", s.listModels)
		api.GET("/projects", s.listProjects)
		api.POST("/projects", s.createProject)
		api.POST("/jobs", s.submitJob)
		api.GET("/jobs", s.listJobs)
		api.GET("/jobs/:id", s.getJob)
		api.POST("/jobs/:id/cancel", s.cancelJob)
		api.POST("/jobs/:id/retry", s.retryJob)
		api.POST("/assets", s.createAsset)
		api.GET("/assets", s.listAssets)
	}

	// SSE 端点
	r.GET("/api/events", s.sse)

	return r
}

// listModels 返回启用的模型及其能力描述
func (s *Server) listModels(c *gin.Context) {
	var models []models.AIModel
	pkg.DB.Where("enabled = ?", true).Order("sort_order asc").Find(&models)

	type modelResp struct {
		models.AIModel
		Capabilities models.Capabilities `json:"capabilities"`
	}
	out := make([]modelResp, 0, len(models))
	for _, m := range models {
		var caps models.Capabilities
		json.Unmarshal([]byte(m.CapabilitiesJSON), &caps)
		// 优先用适配器实时返回的能力
		if a, ok := s.registry.Get(m.Provider); ok {
			caps = a.Capabilities()
		}
		out = append(out, modelResp{AIModel: m, Capabilities: caps})
	}
	c.JSON(http.StatusOK, out)
}

func (s *Server) listProjects(c *gin.Context) {
	var projects []models.AIProject
	pkg.DB.Order("created_at desc").Find(&projects)
	c.JSON(http.StatusOK, projects)
}

func (s *Server) createProject(c *gin.Context) {
	var req struct {
		Title string `json:"title" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	project := models.AIProject{
		UserID:    "local",
		Title:     req.Title,
		CreatedAt: time.Now().Unix(),
	}
	pkg.DB.Create(&project)
	c.JSON(http.StatusCreated, project)
}

// submitJob 创建任务并入队
func (s *Server) submitJob(c *gin.Context) {
	var req models.SubmitJobRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var model models.AIModel
	if err := pkg.DB.First(&model, req.ModelID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "模型不存在"})
		return
	}

	paramsJSON, _ := json.Marshal(req.Params)
	job := models.AIJob{
		ProjectID: req.ProjectID,
		ModelID:   req.ModelID,
		Status:    models.StatusQueued,
		Prompt:    req.Prompt,
		ParamsJSON: string(paramsJSON),
		CreatedAt: time.Now().Unix(),
	}
	if err := pkg.DB.Create(&job).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	// 入队
	taskType := worker.TypeGenImage
	if model.TaskType == string(models.TaskVideo) {
		taskType = worker.TypeGenVideo
	}
	payload, _ := json.Marshal(worker.GenPayload{JobID: job.ID, ModelID: model.ID, Provider: model.Provider})
	task := asynq.NewTask(taskType, payload)
	if _, err := s.client.Enqueue(task); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "入队失败: " + err.Error()})
		return
	}

	s.hub.Broadcast(pkg.Event{Type: "job_created", Data: job})
	c.JSON(http.StatusCreated, job)
}

func (s *Server) listJobs(c *gin.Context) {
	projectID := c.Query("project_id")
	var jobs []models.AIJob
	q := pkg.DB.Order("created_at desc")
	if projectID != "" {
		q = q.Where("project_id = ?", projectID)
	}
	q.Find(&jobs)
	c.JSON(http.StatusOK, jobs)
}

func (s *Server) getJob(c *gin.Context) {
	id := c.Param("id")
	var job models.AIJob
	if err := pkg.DB.First(&job, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "任务不存在"})
		return
	}
	c.JSON(http.StatusOK, job)
}

// cancelJob 取消任务（幂等）
func (s *Server) cancelJob(c *gin.Context) {
	id := c.Param("id")
	var job models.AIJob
	if err := pkg.DB.First(&job, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "任务不存在"})
		return
	}

	// 幂等：已是终态直接返回当前状态
	if job.Status.IsTerminal() {
		c.JSON(http.StatusOK, job)
		return
	}

	// 尝试取消
	if job.Status == models.StatusQueued {
		// 排队中直接取消
		if err := s.svc.Transition(c.Request.Context(), job.ID, models.StatusCanceled, nil); err != nil {
			c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
			return
		}
		s.hub.Broadcast(pkg.Event{Type: "job_update", Data: gin.H{"job_id": job.ID, "status": models.StatusCanceled}})
	} else if job.Status == models.StatusRunning {
		// 运行中：标记 canceling，并尝试上游取消
		if err := s.svc.Transition(c.Request.Context(), job.ID, models.StatusCanceling, func(j *models.AIJob) {
			j.CancelRequestedAt = time.Now().Unix()
		}); err != nil {
			c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
			return
		}
		// 尽力调用上游 cancel（失败不影响）
		if a, ok := s.registry.Get(providerOf(&job)); ok {
			a.Cancel(context.Background(), job.ProviderRequestID)
		}
	}

	pkg.DB.First(&job, id)
	c.JSON(http.StatusOK, job)
}

// retryJob 重新生成：创建全新 job_id
func (s *Server) retryJob(c *gin.Context) {
	id := c.Param("id")
	var old models.AIJob
	if err := pkg.DB.First(&old, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "任务不存在"})
		return
	}

	newJob := models.AIJob{
		ProjectID:   old.ProjectID,
		ParentJobID: &old.ID,
		ModelID:     old.ModelID,
		Status:      models.StatusQueued,
		Prompt:      old.Prompt,
		ParamsJSON:  old.ParamsJSON,
		CreatedAt:   time.Now().Unix(),
	}
	pkg.DB.Create(&newJob)

	var model models.AIModel
	pkg.DB.First(&model, old.ModelID)
	taskType := worker.TypeGenImage
	if model.TaskType == string(models.TaskVideo) {
		taskType = worker.TypeGenVideo
	}
	payload, _ := json.Marshal(worker.GenPayload{JobID: newJob.ID, ModelID: model.ID, Provider: model.Provider})
	s.client.Enqueue(asynq.NewTask(taskType, payload))

	c.JSON(http.StatusCreated, newJob)
}

func (s *Server) createAsset(c *gin.Context) {
	var req struct {
		ProjectID uint   `json:"project_id" binding:"required"`
		AssetType string `json:"asset_type"`
		Tag       string `json:"tag"`
		URL       string `json:"url" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	asset := models.AIAsset{
		ProjectID: req.ProjectID,
		AssetType: req.AssetType,
		Tag:       req.Tag,
		URL:       req.URL,
		CreatedAt: time.Now().Unix(),
	}
	pkg.DB.Create(&asset)
	c.JSON(http.StatusCreated, asset)
}

func (s *Server) listAssets(c *gin.Context) {
	projectID := c.Query("project_id")
	var assets []models.AIAsset
	q := pkg.DB.Order("created_at desc")
	if projectID != "" {
		q = q.Where("project_id = ?", projectID)
	}
	q.Find(&assets)
	c.JSON(http.StatusOK, assets)
}

// sse SSE 实时推送端点
func (s *Server) sse(c *gin.Context) {
	c.Header("Content-Type", "text/event-stream")
	c.Header("Cache-Control", "no-cache")
	c.Header("Connection", "keep-alive")
	c.Header("X-Accel-Buffering", "no")

	ch := s.hub.Subscribe()
	defer s.hub.Unsubscribe(ch)

	// 连接建立即发一个心跳
	fmt.Fprintf(c.Writer, "id: %s\nevent: ready\ndata: {\"ok\":true}\n\n", uuid.NewString())
	c.Writer.Flush()

	ctx := c.Request.Context()
	for {
		select {
		case <-ctx.Done():
			return
		case e := <-ch:
			data, _ := json.Marshal(e)
			fmt.Fprintf(c.Writer, "id: %s\nevent: %s\ndata: %s\n\n", uuid.NewString(), e.Type, data)
			c.Writer.Flush()
		}
	}
}

func providerOf(job *models.AIJob) string {
	var m models.AIModel
	pkg.DB.First(&m, job.ModelID)
	return m.Provider
}
