package api

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"aistudio/backend/internal/models"

	"github.com/gin-gonic/gin"
)

// userID 返回当前登录用户；鉴权中间件保证这里一定有值。
func userID(c *gin.Context) string { return currentUserID(c) }

func fail(c *gin.Context, code int, msg string) {
	c.JSON(code, gin.H{"error": msg})
}

// ---------- 目录 / 健康检查 ----------

func healthHandler(d Deps) gin.HandlerFunc {
	started := time.Now()
	return func(c *gin.Context) {
		ctx, cancel := context.WithTimeout(c.Request.Context(), 750*time.Millisecond)
		defer cancel()

		health := gin.H{"status": "ok", "time": time.Now().Format(time.RFC3339), "uptime_sec": int(time.Since(started).Seconds())}

		if err := d.Store.DB.PingContext(ctx); err != nil {
			health["status"] = "degraded"
			health["mysql"] = gin.H{"ok": false, "error": err.Error()}
		} else {
			health["mysql"] = gin.H{"ok": true}
		}
		if err := d.Redis.Ping(ctx).Err(); err != nil {
			health["status"] = "degraded"
			health["redis"] = gin.H{"ok": false, "error": err.Error()}
		} else {
			health["redis"] = gin.H{"ok": true, "queue_depth": d.Queue.Depth(c.Request.Context())}
		}
		if version, ok := d.Media.CheckFFmpeg(); ok {
			health["ffmpeg"] = gin.H{"ok": true, "version": version}
		} else {
			health["ffmpeg"] = gin.H{"ok": false, "error": "未在 PATH 找到 ffmpeg"}
		}
		health["providers"] = d.Reg.Status()
		c.JSON(http.StatusOK, health)
	}
}

func providersHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"providers": d.Reg.Status()})
	}
}

func listModelsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		list, err := d.Store.ListModels(c.Request.Context(), c.Query("task_type"), c.Query("all") != "1")
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		// 标记各 provider 的密钥就绪情况，前端用来提示「未配置 Key」
		ready := map[string]bool{}
		for _, s := range d.Reg.Status() {
			ready[s.Provider] = s.Ready
		}
		out := make([]gin.H, 0, len(list))
		for _, m := range list {
			out = append(out, gin.H{
				"id": m.ID, "provider": m.Provider, "upstream_model": m.UpstreamModel,
				"task_type": m.TaskType, "display_name": m.DisplayName, "description": m.Description,
				"capabilities": json.RawMessage(m.CapabilitiesJSON),
				"cost_per_unit": m.CostPerUnit, "currency": m.Currency, "enabled": m.Enabled,
				"sort_order": m.SortOrder, "provider_ready": ready[m.Provider],
				"points_cost": modelPointsCostWithDefaults(m),
			})
		}
		c.JSON(http.StatusOK, gin.H{"models": out})
	}
}

// ---------- 项目 ----------

// ownedProject 校验项目归属，非本人或不存在时直接写错误响应并返回 false。
func ownedProject(c *gin.Context, d Deps, id string) bool {
	if strings.TrimSpace(id) == "" {
		return true
	}
	owner, err := d.Store.ProjectOwnerID(c.Request.Context(), id)
	if err != nil {
		fail(c, http.StatusNotFound, "项目不存在")
		return false
	}
	if owner != userID(c) {
		fail(c, http.StatusForbidden, "无权访问该项目")
		return false
	}
	return true
}

func listProjectsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		list, err := d.Store.ListProjects(c.Request.Context(), userID(c))
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"projects": list})
	}
}

func createProjectHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Title string `json:"title"`
		}
		_ = c.ShouldBindJSON(&req)
		if strings.TrimSpace(req.Title) == "" {
			req.Title = "未命名创作"
		}
		p, err := d.Store.CreateProject(c.Request.Context(), userID(c), req.Title)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, p)
	}
}

func getProjectHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !ownedProject(c, d, c.Param("id")) {
			return
		}
		p, err := d.Store.GetProject(c.Request.Context(), c.Param("id"))
		if err != nil {
			fail(c, http.StatusNotFound, "项目不存在")
			return
		}
		c.JSON(http.StatusOK, p)
	}
}

func patchProjectHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !ownedProject(c, d, c.Param("id")) {
			return
		}
		var req struct {
			Title      *string `json:"title"`
			AgentState any     `json:"agent_state"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数错误")
			return
		}
		var state *string
		if req.AgentState != nil {
			b, _ := json.Marshal(req.AgentState)
			s := string(b)
			state = &s
		}
		if err := d.Store.UpdateProject(c.Request.Context(), c.Param("id"), req.Title, state); err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		p, _ := d.Store.GetProject(c.Request.Context(), c.Param("id"))
		c.JSON(http.StatusOK, p)
	}
}

func deleteProjectHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !ownedProject(c, d, c.Param("id")) {
			return
		}
		if err := d.Store.DeleteProject(c.Request.Context(), c.Param("id")); err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true})
	}
}

// ---------- 资产 ----------

func listAssetsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !ownedProject(c, d, c.Query("project_id")) {
			return
		}
		list, err := d.Store.ListAssetsByUser(c.Request.Context(), userID(c), c.Query("project_id"), c.Query("tag"), 100)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"assets": list})
	}
}

func uploadAssetHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		if !ownedProject(c, d, c.PostForm("project_id")) {
			return
		}
		file, err := c.FormFile("file")
		if err != nil {
			fail(c, http.StatusBadRequest, "缺少文件字段 file")
			return
		}
		if file.Size > 20<<20 {
			fail(c, http.StatusBadRequest, "单个文件不能超过 20MB")
			return
		}
		f, err := file.Open()
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		defer f.Close()
		data, err := io.ReadAll(f)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		ext := strings.ToLower(filepath.Ext(file.Filename))
		if ext == "" {
			ext = ".png"
		}
		if !allowedUploadExt(ext) {
			fail(c, http.StatusBadRequest, "不支持的文件类型："+ext)
			return
		}
		_, url, err := d.Media.SaveData("ref", data, ext)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		tag := c.DefaultPostForm("tag", "ref")
		asset, err := d.Store.CreateAsset(c.Request.Context(), c.PostForm("project_id"), "", "ref", tag, url, "")
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		d.Hub.Broadcast("asset.created", asset, asset.ProjectID)
		c.JSON(http.StatusOK, asset)
	}
}

func deleteAssetHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		owner, err := d.Store.AssetOwnerID(c.Request.Context(), c.Param("id"))
		if err != nil {
			fail(c, http.StatusNotFound, "素材不存在")
			return
		}
		if owner != userID(c) {
			fail(c, http.StatusForbidden, "无权删除该素材")
			return
		}
		if err := d.Store.DeleteAsset(c.Request.Context(), c.Param("id")); err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true})
	}
}

// ---------- Agent 分镜 ----------

func planHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Brief      string `json:"brief"`
			TaskType   string `json:"task_type"`
			Style      string `json:"style"`
			Ratio      string `json:"ratio"`
			ModelID    string `json:"model_id"`
			ShotCount  int    `json:"shot_count"`
			ProjectID  string `json:"project_id"`
		}
		if err := c.ShouldBindJSON(&req); err != nil || strings.TrimSpace(req.Brief) == "" {
			fail(c, http.StatusBadRequest, "请填写创作描述 brief")
			return
		}
		if !ownedProject(c, d, req.ProjectID) {
			return
		}
		plan, err := d.Agent.Plan(c.Request.Context(), req.Brief, req.TaskType, req.Style, req.Ratio, req.ModelID, req.ShotCount)
		if err != nil {
			fail(c, http.StatusBadRequest, err.Error())
			return
		}
		if req.ProjectID != "" {
			if b, err := json.Marshal(plan); err == nil {
				s := string(b)
				_ = d.Store.UpdateProject(c.Request.Context(), req.ProjectID, nil, &s)
			}
		}
		c.JSON(http.StatusOK, plan)
	}
}

// allowedUploadExt 上传文件扩展名白名单，防止写入任意类型文件。
func allowedUploadExt(ext string) bool {
	switch ext {
	case ".jpg", ".jpeg", ".png", ".webp", ".gif",
		".mp4", ".webm", ".mov",
		".md", ".txt", ".json", ".csv",
		".splat", ".ply", ".glb", ".gltf",
		".mp3", ".wav", ".ogg":
		return true
	}
	return false
}

var _ = models.StatusQueued
