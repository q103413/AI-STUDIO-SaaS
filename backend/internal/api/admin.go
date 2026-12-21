package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"aistudio/backend/internal/auth"
	"aistudio/backend/internal/models"
	"aistudio/backend/internal/store"

	"github.com/gin-gonic/gin"
)

// defaultSettings 返回 .env / 代码层面的默认配置，作为 DB 覆盖的兜底。
func defaultSettings(d Deps) models.Settings {
	return models.Settings{
		SiteName:        "AI Studio Workbench",
		Announcement:    "",
		SignupBonus:     d.Cfg.SignupBonus,
		TokenTTLHours:   d.Cfg.TokenTTLHours,
		RegisterEnabled: true,
		Packages:        defaultPackages(),
	}
}

func loadSettings(ctx context.Context, d Deps) models.Settings {
	s, err := d.Store.LoadAppSettings(ctx, defaultSettings(d))
	if err != nil {
		return defaultSettings(d)
	}
	return s
}

// requireAdmin 在 requireAuth 之上校验 role=admin。
func requireAdmin() gin.HandlerFunc {
	return func(c *gin.Context) {
		u := currentUser(c)
		if u == nil || u.Role != "admin" {
			c.JSON(http.StatusForbidden, gin.H{"error": "需要管理员权限"})
			c.Abort()
			return
		}
		c.Next()
	}
}

func pageParams(c *gin.Context) (page, size, offset int) {
	page, _ = strconv.Atoi(c.DefaultQuery("page", "1"))
	size, _ = strconv.Atoi(c.DefaultQuery("size", "20"))
	if page < 1 {
		page = 1
	}
	if size < 1 || size > 100 {
		size = 20
	}
	return page, size, (page - 1) * size
}

// GET /api/admin/overview
func adminOverviewHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		o, err := d.Store.AdminOverview(c.Request.Context())
		if err != nil {
			fail(c, http.StatusInternalServerError, "统计失败: "+err.Error())
			return
		}
		c.JSON(http.StatusOK, o)
	}
}

// GET /api/admin/users?q=&status=&role=&page=&size=
func adminListUsersHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		page, size, offset := pageParams(c)
		users, total, err := d.Store.ListUsers(c.Request.Context(), c.Query("q"), c.Query("status"), c.Query("role"), size, offset)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"users": users, "total": total, "page": page, "size": size})
	}
}

// GET /api/admin/users/:id —— 用户详情 + 最近任务 + 积分流水
func adminGetUserHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		id := c.Param("id")
		u, err := d.Store.GetAdminUser(ctx, id)
		if errors.Is(err, store.ErrNotFound) {
			fail(c, http.StatusNotFound, "用户不存在")
			return
		}
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		jobs, _ := d.Store.ListJobsByUser(ctx, id, "", "", "", 12, 0)
		logs, _ := d.Store.ListPointLogs(ctx, id, 20)
		projects, _ := d.Store.ListProjects(ctx, id)
		c.JSON(http.StatusOK, gin.H{"user": u, "jobs": jobs, "logs": logs, "projects": projects})
	}
}

// PATCH /api/admin/users/:id {nickname,email,role,status}
func adminPatchUserHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		id := c.Param("id")
		var req struct {
			Nickname *string `json:"nickname"`
			Email    *string `json:"email"`
			Role     *string `json:"role"`
			Status   *int    `json:"status"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数格式错误")
			return
		}
		target, err := d.Store.GetAdminUser(ctx, id)
		if errors.Is(err, store.ErrNotFound) {
			fail(c, http.StatusNotFound, "用户不存在")
			return
		}
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		if req.Role != nil {
			if *req.Role != "user" && *req.Role != "admin" {
				fail(c, http.StatusBadRequest, "角色只能是 user 或 admin")
				return
			}
			if target.Role == "admin" && *req.Role != "admin" {
				if n, err := d.Store.CountAdmins(ctx); err == nil && n <= 1 {
					fail(c, http.StatusBadRequest, "至少保留一个管理员，不能把最后一个管理员降级")
					return
				}
			}
		}
		if req.Status != nil {
			if *req.Status != 0 && *req.Status != 1 {
				fail(c, http.StatusBadRequest, "状态只能是 0（停用）或 1（正常）")
				return
			}
			if *req.Status == 0 {
				if target.ID == currentUserID(c) {
					fail(c, http.StatusBadRequest, "不能停用自己的账号")
					return
				}
				if target.Role == "admin" {
					if n, err := d.Store.CountAdmins(ctx); err == nil && n <= 1 {
						fail(c, http.StatusBadRequest, "至少保留一个可用管理员")
						return
					}
				}
			}
		}
		if err := d.Store.UpdateUserProfile(ctx, id, req.Nickname, req.Email, req.Role, req.Status); err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		u, _ := d.Store.GetAdminUser(ctx, id)
		c.JSON(http.StatusOK, gin.H{"user": u})
	}
}

// POST /api/admin/users/:id/points {delta, reason}
func adminAdjustPointsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		id := c.Param("id")
		var req struct {
			Delta  int64  `json:"delta"`
			Reason string `json:"reason"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数格式错误")
			return
		}
		if req.Delta == 0 {
			fail(c, http.StatusBadRequest, "调整数量不能为 0")
			return
		}
		if req.Delta > 10_000_000 || req.Delta < -10_000_000 {
			fail(c, http.StatusBadRequest, "单次调整不能超过 1000 万积分")
			return
		}
		reason := strings.TrimSpace(req.Reason)
		if reason == "" {
			reason = "管理员手动调整"
		}
		if len([]rune(reason)) > 80 {
			fail(c, http.StatusBadRequest, "备注最多 80 字")
			return
		}
		if _, err := d.Store.GetAdminUser(ctx, id); errors.Is(err, store.ErrNotFound) {
			fail(c, http.StatusNotFound, "用户不存在")
			return
		}
		balance, err := d.Store.AdjustPoints(ctx, id, req.Delta, models.PointsKindAdjust, reason, "")
		if errors.Is(err, store.ErrInsufficientPoints) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "扣减后余额不能为负"})
			return
		}
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		if u, err := d.Store.GetUserByID(ctx, id); err == nil {
			d.Hub.Broadcast("points.updated", gin.H{"balance": balance, "reason": "adjust"}, "")
			_ = u
		}
		c.JSON(http.StatusOK, gin.H{"ok": true, "balance": balance})
	}
}

// POST /api/admin/users/:id/password {password}
func adminResetPasswordHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Password string `json:"password"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数格式错误")
			return
		}
		if len(req.Password) < 6 || len(req.Password) > 64 {
			fail(c, http.StatusBadRequest, "密码长度需 6-64 位")
			return
		}
		hash, err := auth.HashPassword(req.Password)
		if err != nil {
			fail(c, http.StatusInternalServerError, "密码加密失败")
			return
		}
		if err := d.Store.SetPassword(c.Request.Context(), c.Param("id"), hash); err != nil {
			if errors.Is(err, store.ErrNotFound) {
				fail(c, http.StatusNotFound, "用户不存在")
				return
			}
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true})
	}
}

// DELETE /api/admin/users/:id —— 连带删除项目 / 任务 / 资产 / 流水
func adminDeleteUserHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		id := c.Param("id")
		if id == currentUserID(c) {
			fail(c, http.StatusBadRequest, "不能删除自己的账号")
			return
		}
		target, err := d.Store.GetAdminUser(ctx, id)
		if errors.Is(err, store.ErrNotFound) {
			fail(c, http.StatusNotFound, "用户不存在")
			return
		}
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		if target.Role == "admin" {
			if n, err := d.Store.CountAdmins(ctx); err == nil && n <= 1 {
				fail(c, http.StatusBadRequest, "至少保留一个管理员")
				return
			}
		}
		if err := d.Store.DeleteUserCascade(ctx, id); err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true})
	}
}

// GET /api/admin/logs?kind=&q=&page=&size=
func adminLogsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		page, size, offset := pageParams(c)
		logs, total, err := d.Store.ListAllPointLogs(c.Request.Context(), c.Query("kind"), c.Query("q"), size, offset)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"logs": logs, "total": total, "page": page, "size": size})
	}
}

// ---------- 模型管理 ----------

func adminModelPayload(m models.Model, ready map[string]bool) gin.H {
	return gin.H{
		"id": m.ID, "provider": m.Provider, "upstream_model": m.UpstreamModel,
		"task_type": m.TaskType, "display_name": m.DisplayName, "description": m.Description,
		"capabilities": json.RawMessage(m.CapabilitiesJSON),
		"cost_per_unit": m.CostPerUnit, "currency": m.Currency, "enabled": m.Enabled,
		"sort_order": m.SortOrder, "provider_ready": ready[m.Provider],
		"points_cost": modelPointsCostWithDefaults(m),
	}
}

// GET /api/admin/models —— 含被停用的模型
func adminListModelsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		list, err := d.Store.ListModels(c.Request.Context(), c.Query("task_type"), false)
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		ready := map[string]bool{}
		for _, s := range d.Reg.Status() {
			ready[s.Provider] = s.Ready
		}
		out := make([]gin.H, 0, len(list))
		for _, m := range list {
			out = append(out, adminModelPayload(m, ready))
		}
		c.JSON(http.StatusOK, gin.H{"models": out})
	}
}

// PATCH /api/admin/models/:id {enabled,display_name,description,cost_per_unit,sort_order}
func adminPatchModelHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		ctx := c.Request.Context()
		m, err := d.Store.GetModel(ctx, c.Param("id"))
		if errors.Is(err, store.ErrNotFound) {
			fail(c, http.StatusNotFound, "模型不存在")
			return
		}
		if err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		var req struct {
			Enabled     *bool    `json:"enabled"`
			DisplayName *string  `json:"display_name"`
			Description *string  `json:"description"`
			CostPerUnit *float64 `json:"cost_per_unit"`
			SortOrder   *int     `json:"sort_order"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数格式错误")
			return
		}
		if req.DisplayName != nil {
			name := strings.TrimSpace(*req.DisplayName)
			if name == "" || len([]rune(name)) > 60 {
				fail(c, http.StatusBadRequest, "模型名称需 1-60 字")
				return
			}
			m.DisplayName = name
		}
		if req.Description != nil {
			m.Description = strings.TrimSpace(*req.Description)
		}
		if req.CostPerUnit != nil {
			if *req.CostPerUnit < 0 || *req.CostPerUnit > 10000 {
				fail(c, http.StatusBadRequest, "单价需在 0-10000 之间")
				return
			}
			m.CostPerUnit = *req.CostPerUnit
		}
		if req.SortOrder != nil {
			m.SortOrder = *req.SortOrder
		}
		if req.Enabled != nil {
			m.Enabled = *req.Enabled
		}
		if err := d.Store.UpdateModel(ctx, *m); err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		updated, _ := d.Store.GetModel(ctx, m.ID)
		ready := map[string]bool{}
		for _, s := range d.Reg.Status() {
			ready[s.Provider] = s.Ready
		}
		c.JSON(http.StatusOK, gin.H{"model": adminModelPayload(*updated, ready)})
	}
}

// ---------- 系统配置 ----------

// GET /api/settings/public 公开的站点配置（登录页 / 工作台公告用，不含任何敏感信息）。
func publicSettingsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		s := loadSettings(c.Request.Context(), d)
		c.JSON(http.StatusOK, gin.H{
			"site_name":           s.SiteName,
			"announcement":        s.Announcement,
			"register_enabled":    s.RegisterEnabled,
			"signup_bonus_points": s.SignupBonus,
		})
	}
}

// GET /api/admin/settings
func adminGetSettingsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		s := loadSettings(c.Request.Context(), d)
		masked := d.Cfg.AuthSecret
		if len(masked) > 6 {
			masked = masked[:4] + "****" + masked[len(masked)-2:]
		} else {
			masked = "****"
		}
		c.JSON(http.StatusOK, gin.H{
			"settings": s,
			"env": gin.H{
				"app_port":       d.Cfg.Port,
				"public_base":    d.Cfg.PublicBase,
				"storage_dir":    d.Cfg.StorageDir,
				"mock_enabled":   d.Cfg.MockEnabled,
				"auth_secret":    masked,
				"go_env":         d.Cfg.Env,
				"provider_status": d.Reg.Status(),
			},
		})
	}
}

// PUT /api/admin/settings
func adminSaveSettingsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			SiteName        *string               `json:"site_name"`
			Announcement    *string               `json:"announcement"`
			SignupBonus     *int64                `json:"signup_bonus_points"`
			TokenTTLHours   *int                  `json:"token_ttl_hours"`
			RegisterEnabled *bool                 `json:"register_enabled"`
			Packages        *[]models.PointPackage `json:"packages"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数格式错误")
			return
		}
		kv := map[string]string{}
		if req.SiteName != nil {
			name := strings.TrimSpace(*req.SiteName)
			if name == "" || len([]rune(name)) > 60 {
				fail(c, http.StatusBadRequest, "站点名称需 1-60 字")
				return
			}
			kv[store.SettingSiteName] = name
		}
		if req.Announcement != nil {
			if len([]rune(*req.Announcement)) > 500 {
				fail(c, http.StatusBadRequest, "公告最多 500 字")
				return
			}
			kv[store.SettingAnnouncement] = strings.TrimSpace(*req.Announcement)
		}
		if req.SignupBonus != nil {
			if *req.SignupBonus < 0 || *req.SignupBonus > 1_000_000 {
				fail(c, http.StatusBadRequest, "注册赠送积分需在 0-1000000 之间")
				return
			}
			kv[store.SettingSignupBonus] = strconv.FormatInt(*req.SignupBonus, 10)
		}
		if req.TokenTTLHours != nil {
			if *req.TokenTTLHours < 1 || *req.TokenTTLHours > 24*365 {
				fail(c, http.StatusBadRequest, "令牌有效期需在 1-8760 小时之间")
				return
			}
			kv[store.SettingTokenTTL] = strconv.Itoa(*req.TokenTTLHours)
		}
		if req.RegisterEnabled != nil {
			kv[store.SettingRegisterEnabled] = "0"
			if *req.RegisterEnabled {
				kv[store.SettingRegisterEnabled] = "1"
			}
		}
		if req.Packages != nil {
			list := *req.Packages
			if len(list) == 0 || len(list) > 8 {
				fail(c, http.StatusBadRequest, "充值套餐需 1-8 档")
				return
			}
			seen := map[string]bool{}
			for _, p := range list {
				p.ID = strings.TrimSpace(p.ID)
				p.Name = strings.TrimSpace(p.Name)
				if p.ID == "" || p.Name == "" || seen[p.ID] {
					fail(c, http.StatusBadRequest, "套餐 id / 名称不能为空且 id 不能重复")
					return
				}
				seen[p.ID] = true
				if p.Points <= 0 || p.Price < 0 {
					fail(c, http.StatusBadRequest, "套餐积分需大于 0，价格不能为负")
					return
				}
			}
			raw, err := json.Marshal(list)
			if err != nil {
				fail(c, http.StatusInternalServerError, err.Error())
				return
			}
			kv[store.SettingPackages] = string(raw)
		}
		if err := d.Store.SaveSettings(c.Request.Context(), kv); err != nil {
			fail(c, http.StatusInternalServerError, err.Error())
			return
		}
		c.JSON(http.StatusOK, gin.H{"ok": true, "settings": loadSettings(c.Request.Context(), d)})
	}
}
