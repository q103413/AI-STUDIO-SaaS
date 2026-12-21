package api

import (
	"context"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"

	"aistudio/backend/internal/auth"
	"aistudio/backend/internal/models"
	"aistudio/backend/internal/store"

	"github.com/gin-gonic/gin"
)

const ctxUserID = "auth_user_id"
const ctxUser = "auth_user"

var usernameRe = regexp.MustCompile(`^[a-zA-Z0-9_\-.]{3,32}$`)

// requireAuth 从 Authorization: Bearer <token>（或 ?token= 供 SSE 使用）解析登录态，
// 并把用户实体放进 context，后续 handler / requireAdmin 直接复用。
func requireAuth(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		raw := strings.TrimSpace(c.GetHeader("Authorization"))
		if strings.HasPrefix(strings.ToLower(raw), "bearer ") {
			raw = strings.TrimSpace(raw[7:])
		}
		if raw == "" {
			raw = strings.TrimSpace(c.Query("token"))
		}
		if raw == "" {
			fail(c, http.StatusUnauthorized, "请先登录")
			c.Abort()
			return
		}
		uid, err := auth.Parse(d.Cfg.AuthSecret, raw)
		if err != nil {
			fail(c, http.StatusUnauthorized, err.Error())
			c.Abort()
			return
		}
		u, err := d.Store.GetUserByID(c.Request.Context(), uid)
		if err != nil {
			fail(c, http.StatusUnauthorized, "账号不存在，请重新登录")
			c.Abort()
			return
		}
		if u.Status != 1 {
			fail(c, http.StatusForbidden, "账号已停用，请联系管理员")
			c.Abort()
			return
		}
		c.Set(ctxUserID, u.ID)
		c.Set(ctxUser, u)
		c.Next()
	}
}

// currentUserID 返回当前登录用户，未登录返回空串。
func currentUserID(c *gin.Context) string {
	if v, ok := c.Get(ctxUserID); ok {
		if s, _ := v.(string); s != "" {
			return s
		}
	}
	return ""
}

// currentUser 返回中间件放进 context 的用户实体。
func currentUser(c *gin.Context) *models.User {
	if v, ok := c.Get(ctxUser); ok {
		if u, _ := v.(*models.User); u != nil {
			return u
		}
	}
	return nil
}

func authPayload(cfg *Deps, u *models.User) gin.H {
	s := loadSettings(context.Background(), *cfg)
	token := auth.Sign(cfg.Cfg.AuthSecret, u.ID, time.Duration(s.TokenTTLHours)*time.Hour)
	return gin.H{"token": token, "user": u}
}

// POST /api/auth/register
func registerHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Username string `json:"username"`
			Password string `json:"password"`
			Nickname string `json:"nickname"`
			Email    string `json:"email"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数格式错误")
			return
		}
		settings := loadSettings(c.Request.Context(), d)
		if !settings.RegisterEnabled {
			fail(c, http.StatusForbidden, "管理员已关闭注册，请联系管理员开通账号")
			return
		}
		req.Username = strings.TrimSpace(req.Username)
		if !usernameRe.MatchString(req.Username) {
			fail(c, http.StatusBadRequest, "用户名需 3-32 位，仅支持字母、数字、下划线、点、短横线")
			return
		}
		if len(req.Password) < 6 || len(req.Password) > 64 {
			fail(c, http.StatusBadRequest, "密码长度需 6-64 位")
			return
		}
		email := strings.TrimSpace(req.Email)
		if email != "" && !strings.Contains(email, "@") {
			fail(c, http.StatusBadRequest, "邮箱格式不正确")
			return
		}
		nickname := strings.TrimSpace(req.Nickname)
		if nickname == "" {
			nickname = req.Username
		}
		hash, err := auth.HashPassword(req.Password)
		if err != nil {
			fail(c, http.StatusInternalServerError, "密码加密失败")
			return
		}
		u, err := d.Store.CreateUser(c.Request.Context(), req.Username, email, nickname, hash, settings.SignupBonus)
		if errors.Is(err, store.ErrUsernameTaken) {
			fail(c, http.StatusConflict, err.Error())
			return
		}
		if err != nil {
			fail(c, http.StatusInternalServerError, "注册失败: "+err.Error())
			return
		}
		d.Store.TouchLogin(c.Request.Context(), u.ID)
		c.JSON(http.StatusOK, authPayload(&d, u))
	}
}

// POST /api/auth/login
func loginHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			fail(c, http.StatusBadRequest, "参数格式错误")
			return
		}
		u, hash, err := d.Store.GetUserByUsername(c.Request.Context(), strings.TrimSpace(req.Username))
		if err != nil || !auth.CheckPassword(hash, req.Password) {
			fail(c, http.StatusUnauthorized, "用户名或密码不正确")
			return
		}
		if u.Status != 1 {
			fail(c, http.StatusForbidden, "账号已停用，请联系管理员")
			return
		}
		d.Store.TouchLogin(c.Request.Context(), u.ID)
		c.JSON(http.StatusOK, authPayload(&d, u))
	}
}

// GET /api/auth/me
func meHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		u, err := d.Store.GetUserByID(c.Request.Context(), currentUserID(c))
		if err != nil {
			fail(c, http.StatusUnauthorized, "账号不存在或已停用")
			return
		}
		c.JSON(http.StatusOK, gin.H{"user": u})
	}
}

// POST /api/auth/logout —— 无状态令牌，客户端丢弃即可。
func logoutHandler() gin.HandlerFunc {
	return func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"ok": true}) }
}
