package api

import (
	"net/http"
	"strings"
	"time"

	"aistudio/backend/internal/adapters"
	"aistudio/backend/internal/agent"
	"aistudio/backend/internal/config"
	"aistudio/backend/internal/lock"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/queue"
	"aistudio/backend/internal/sse"
	"aistudio/backend/internal/store"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

type Deps struct {
	Cfg   *config.Config
	Store *store.Store
	Reg   *adapters.Registry
	Hub   *sse.Hub
	Queue *queue.Queue
	Agent *agent.Service
	Media *media.Media
	Locks *lock.RedisLock
	Redis *redis.Client
}

func Build(d Deps) *gin.Engine {
	if d.Cfg.Env == "prod" {
		gin.SetMode(gin.ReleaseMode)
	}
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery())
	// CORS：开发模式放开；生产模式仅允许配置的来源（同源部署且未配置来源时直接关闭 CORS）。
	if !d.Cfg.Production() || d.Cfg.CORSOrigin != "" {
		origins := []string{"*"}
		if d.Cfg.Production() {
			origins = []string{d.Cfg.CORSOrigin}
		}
		r.Use(cors.New(cors.Config{
			AllowOrigins:     origins,
			AllowMethods:     []string{"GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"},
			AllowHeaders:     []string{"Origin", "Content-Type", "Authorization", "X-User-Id", "Accept"},
			ExposeHeaders:    []string{"Content-Length"},
			AllowCredentials: false,
			MaxAge:           12 * time.Hour,
		}))
	}
	r.MaxMultipartMemory = 32 << 20

	// 本地对象存储静态托管（生产建议换成 OSS/S3/CDN，但对外 URL 契约不变）
	r.Static("/media", d.Cfg.StorageDir)

	api := r.Group("/api")
	{
		// 公开接口：健康检查、厂商状态、模型目录、注册登录
		api.GET("/health", healthHandler(d))
		api.GET("/providers", providersHandler(d))
		api.GET("/models", listModelsHandler(d))
		api.POST("/auth/register", registerHandler(d))
		api.POST("/auth/login", loginHandler(d))
		api.GET("/points/packages", pointsPackagesHandler(d))
		api.GET("/settings/public", publicSettingsHandler(d))

		// 需要登录：项目 / 任务 / 资产 / Agent / 积分 / SSE
		authed := api.Group("")
		authed.Use(requireAuth(d))
		{
			authed.GET("/auth/me", meHandler(d))
			authed.POST("/auth/logout", logoutHandler())

			authed.GET("/points/summary", pointsSummaryHandler(d))
			authed.GET("/points/logs", pointsLogsHandler(d))
			authed.POST("/points/recharge", rechargeHandler(d))

			authed.GET("/projects", listProjectsHandler(d))
			authed.POST("/projects", createProjectHandler(d))
			authed.GET("/projects/:id", getProjectHandler(d))
			authed.PATCH("/projects/:id", patchProjectHandler(d))
			authed.DELETE("/projects/:id", deleteProjectHandler(d))

			authed.GET("/jobs", listJobsHandler(d))
			authed.POST("/jobs", createJobHandler(d))
			authed.GET("/jobs/:id", getJobHandler(d))
			authed.POST("/jobs/:id/cancel", cancelJobHandler(d))
			authed.POST("/jobs/:id/retry", retryJobHandler(d))

			authed.GET("/assets", listAssetsHandler(d))
			authed.POST("/assets", uploadAssetHandler(d))
			authed.DELETE("/assets/:id", deleteAssetHandler(d))

			authed.POST("/agent/plan", planHandler(d))
			authed.GET("/events", eventsHandler(d))
		}

		// 管理后台：仅 role=admin
		admin := api.Group("/admin")
		admin.Use(requireAuth(d), requireAdmin())
		{
			admin.GET("/overview", adminOverviewHandler(d))

			admin.GET("/users", adminListUsersHandler(d))
			admin.GET("/users/:id", adminGetUserHandler(d))
			admin.PATCH("/users/:id", adminPatchUserHandler(d))
			admin.POST("/users/:id/points", adminAdjustPointsHandler(d))
			admin.POST("/users/:id/password", adminResetPasswordHandler(d))
			admin.DELETE("/users/:id", adminDeleteUserHandler(d))
			admin.GET("/logs", adminLogsHandler(d))

			admin.GET("/models", adminListModelsHandler(d))
			admin.PATCH("/models/:id", adminPatchModelHandler(d))

			admin.GET("/settings", adminGetSettingsHandler(d))
			admin.PUT("/settings", adminSaveSettingsHandler(d))
		}
	}
	r.NoRoute(func(c *gin.Context) {
		if strings.HasPrefix(c.Request.URL.Path, "/api") {
			c.JSON(http.StatusNotFound, gin.H{"error": "接口不存在"})
			return
		}
		c.String(http.StatusNotFound, "AI Studio API 已就绪。前端请访问 http://127.0.0.1:5173")
	})
	return r
}
