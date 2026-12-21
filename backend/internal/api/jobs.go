package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"aistudio/backend/internal/agent"
	"aistudio/backend/internal/models"
	"aistudio/backend/internal/store"

	"github.com/gin-gonic/gin"
)

type createJobReq struct {
	ProjectID      string         `json:"project_id"`
	ParentJobID    string         `json:"parent_job_id"`
	ModelID        string         `json:"model_id"`
	Mode           string         `json:"mode"`
	Prompt         string         `json:"prompt"`
	NegativePrompt string         `json:"negative_prompt"`
	Style          string         `json:"style"`
	Ratio          string         `json:"ratio"`
	Params         map[string]any `json:"params"`
	RefImages      []string       `json:"ref_images"`
}

// sanitizeParams 只保留 capabilities 里声明过的参数，并补默认值（防脏字段与上游报错）。
func sanitizeParams(caps agent.Capabilities, in map[string]any) map[string]any {
	out := map[string]any{}
	for _, spec := range caps.Params {
		if spec.Default != nil {
			out[spec.Key] = spec.Default
		}
	}
	for _, spec := range caps.Params {
		if v, ok := in[spec.Key]; ok && v != nil {
			out[spec.Key] = v
		}
	}
	return out
}

func modeOf(taskType string, refs int, mode string) string {
	if mode != "" {
		return mode
	}
	if taskType == "doc" {
		return "t2d"
	}
	if taskType == "video" {
		if refs > 0 {
			return "i2v"
		}
		return "t2v"
	}
	if refs > 0 {
		return "i2i"
	}
	return "t2i"
}

func createJobHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req createJobReq
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "请求体解析失败: "+err.Error())
			return
		}
		if strings.TrimSpace(req.Prompt) == "" {
			fail(c, http.StatusBadRequest, "提示词 prompt 不能为空")
			return
		}
		ctx := c.Request.Context()

		model, reason, err := d.Agent.SelectModel(ctx, inferTaskType(req.Mode), modeOf(inferTaskType(req.Mode), len(req.RefImages), req.Mode), req.ModelID)
		if err != nil {
			fail(c, http.StatusBadRequest, err.Error())
			return
		}
		if !d.Reg.Ready(model.Provider) && model.Provider != "mock" {
			// 不硬拦：用户可能稍后配 Key，但要给出明确提示
			c.Header("X-Provider-Warning", "provider-not-ready")
		}
		caps := agent.ParseCapabilities(model.CapabilitiesJSON)
		if caps.MaxRefImages >= 0 && len(req.RefImages) > caps.MaxRefImages {
			req.RefImages = req.RefImages[:caps.MaxRefImages]
		}
		params := sanitizeParams(caps, req.Params)
		if req.Ratio != "" {
			params["ratio"] = req.Ratio
		}
		var prompt, negative string
		if model.TaskType == "doc" {
			// 文档是文本任务：不做画面风格拼接，负向词也用不上
			prompt = strings.TrimSpace(req.Prompt)
			negative = ""
		} else {
			prompt, negative = agent.CompilePrompt(req.Prompt, req.Style, req.NegativePrompt)
		}

		paramsJSON, _ := json.Marshal(params)
		uid := userID(c)
		if !ownedProject(c, d, req.ProjectID) {
			return
		}
		// 先算价：余额不足直接拒绝，不产生脏任务
		cost := modelPointsCost(*model, model.TaskType, params)
		if u, err := d.Store.GetUserByID(ctx, uid); err == nil && u.Points < cost {
			c.JSON(http.StatusPaymentRequired, gin.H{
				"error":   "积分不足，请先充值",
				"code":    "insufficient_points",
				"balance": u.Points,
				"cost":    cost,
			})
			return
		}

		job, err := d.Store.CreateJob(ctx, store.NewJob{
			ProjectID:      req.ProjectID,
			ParentJobID:    req.ParentJobID,
			ModelID:        model.ID,
			Provider:       model.Provider,
			TaskType:       model.TaskType,
			Prompt:         prompt,
			NegativePrompt: negative,
			ParamsJSON:     string(paramsJSON),
			RefImages:      req.RefImages,
		})
		if err != nil {
			fail(c, http.StatusInternalServerError, "创建任务失败: "+err.Error())
			return
		}
		// 原子扣费；并发下扣失败（余额被别人花掉）则回收任务
		balance, err := chargeForJob(ctx, d, uid, job.ID, cost, "生成 · "+model.DisplayName)
		if err != nil {
			_, _ = d.Store.MarkCanceled(ctx, job.ID, "insufficient_points")
			if errors.Is(err, store.ErrInsufficientPoints) {
				c.JSON(http.StatusPaymentRequired, gin.H{
					"error": "积分不足，请先充值", "code": "insufficient_points", "cost": cost,
				})
				return
			}
			fail(c, http.StatusInternalServerError, "扣减积分失败: "+err.Error())
			return
		}
		if err := d.Queue.Enqueue(ctx, job.ID); err != nil {
			_, _ = d.Store.FinishJob(ctx, job.ID, models.StatusFailed, "", "", "入队失败: "+err.Error(), nil, 0, 0)
			_, _, _ = d.Store.RefundJobPoints(ctx, job.ID, "入队失败自动退还")
			fail(c, http.StatusInternalServerError, "任务入队失败（检查 Redis）: "+err.Error())
			return
		}
		d.Hub.Broadcast("job.created", job, job.ProjectID)
		c.JSON(http.StatusOK, gin.H{
			"job": job, "model": model, "match_reason": reason,
			"provider_ready": d.Reg.Ready(model.Provider),
			"points_cost":    cost, "balance": balance,
		})
	}
}

func inferTaskType(mode string) string {
	switch mode {
	case "t2v", "i2v", "first_last_frame":
		return "video"
	case "doc", "t2d":
		return "doc"
	}
	return "image"
}

func listJobsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		limit := 50
		offset := 0
		if v := c.Query("limit"); v != "" {
			if n, err := time.ParseDuration(v + "s"); err == nil {
				limit = int(n.Seconds())
			}
		}
		if !ownedProject(c, d, c.Query("project_id")) {
			return
		}
		list, err := d.Store.ListJobsByUser(c.Request.Context(), userID(c), c.Query("project_id"),
			c.Query("status"), c.Query("task_type"), limit, offset)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"jobs": list})
	}
}

func getJobHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		job, err := d.Store.GetJobByUser(c.Request.Context(), c.Param("id"), userID(c))
		if err != nil {
			fail(c, http.StatusNotFound, "任务不存在")
			return
		}
		c.JSON(http.StatusOK, job)
	}
}

// cancelJobHandler 幂等：重复调用返回 200 + 当前状态；加 Redis 锁防与轮询并发写库。
func cancelJobHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		id := c.Param("id")
		unlock, ok := d.Locks.TryLock(ctx, "job:lock:"+id, 30*time.Second)
		if !ok {
			fail(c, http.StatusConflict, "该任务正在处理中，请稍后重试")
			return
		}
		defer unlock()

		job, err := d.Store.GetJobByUser(ctx, id, userID(c))
		if err != nil {
			fail(c, http.StatusNotFound, "任务不存在")
			return
		}
		if models.IsTerminal(job.Status) {
			c.JSON(http.StatusOK, gin.H{"ok": true, "status": job.Status, "message": "任务已处于终态"})
			return
		}
		status, _ := d.Store.RequestCancel(ctx, id)
		upstream := "not_supported"
		if job.Status == models.StatusQueued {
			_, _ = d.Store.MarkCanceled(ctx, id, "canceled_before_start")
			upstream = "canceled_before_start"
		} else if adapter, ok := d.Reg.Get(job.Provider); ok {
			if canceled, _ := adapter.Cancel(ctx, job); canceled {
				_, _ = d.Store.MarkCanceled(ctx, id, "upstream_canceled")
				upstream = "upstream_canceled"
			}
		}
		updated, _ := d.Store.GetJob(ctx, id)
		if updated != nil {
			d.Hub.Broadcast("job.updated", updated, updated.ProjectID)
			status = updated.Status
			if status == models.StatusCanceled {
				_, _, _ = d.Store.RefundJobPoints(ctx, id, "任务取消，积分已退还")
			}
		}
		c.JSON(http.StatusOK, gin.H{
			"ok": true, "status": status, "upstream": upstream,
			"message": "已请求取消；积分将自动退还",
		})
	}
}

func retryJobHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		old, err := d.Store.GetJobByUser(ctx, c.Param("id"), userID(c))
		if err != nil {
			fail(c, http.StatusNotFound, "任务不存在")
			return
		}
		var params map[string]any
		_ = json.Unmarshal([]byte(old.ParamsJSON), &params)
		model, err := d.Store.GetModel(ctx, old.ModelID)
		if err != nil {
			fail(c, http.StatusBadRequest, "原模型已下架，无法重试")
			return
		}
		cost := modelPointsCost(*model, model.TaskType, params)
		uid := userID(c)
		if u, err := d.Store.GetUserByID(ctx, uid); err == nil && u.Points < cost {
			c.JSON(http.StatusPaymentRequired, gin.H{
				"error": "积分不足，请先充值", "code": "insufficient_points", "balance": u.Points, "cost": cost,
			})
			return
		}
		job, err := d.Store.CreateJob(ctx, store.NewJob{
			ProjectID:      old.ProjectID,
			ParentJobID:    old.ID,
			ModelID:        old.ModelID,
			Provider:       old.Provider,
			TaskType:       old.TaskType,
			Prompt:         old.Prompt,
			NegativePrompt: old.NegativePrompt,
			ParamsJSON:     old.ParamsJSON,
			RefImages:      old.RefImages,
		})
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		if _, err := chargeForJob(ctx, d, uid, job.ID, cost, "重新生成 · "+model.DisplayName); err != nil {
			_, _ = d.Store.MarkCanceled(ctx, job.ID, "insufficient_points")
			fail(c, http.StatusPaymentRequired, "积分不足，请先充值")
			return
		}
		if err := d.Queue.Enqueue(ctx, job.ID); err != nil {
			_, _ = d.Store.FinishJob(ctx, job.ID, models.StatusFailed, "", "", "入队失败: "+err.Error(), nil, 0, 0)
			_, _, _ = d.Store.RefundJobPoints(ctx, job.ID, "入队失败自动退还")
			fail(c, http.StatusInternalServerError, "入队失败: "+err.Error())
			return
		}
		d.Hub.Broadcast("job.created", job, job.ProjectID)
		c.JSON(http.StatusOK, job)
	}
}
