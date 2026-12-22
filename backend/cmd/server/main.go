package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"aistudio/backend/internal/adapters"
	"aistudio/backend/internal/agent"
	"aistudio/backend/internal/api"
	"aistudio/backend/internal/config"
	"aistudio/backend/internal/db"
	"aistudio/backend/internal/lock"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/queue"
	"aistudio/backend/internal/seed"
	"aistudio/backend/internal/sse"
	"aistudio/backend/internal/store"
	"aistudio/backend/internal/worker"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"
)

func main() {
	cfg := config.Load()
	log.Printf("AI Studio 后端启动：env=%s port=%d storage=%s", cfg.Env, cfg.Port, cfg.StorageDir)

	if cfg.Production() {
		gin.SetMode(gin.ReleaseMode)
		if cfg.AuthSecret == "ai-studio-local-dev-secret-change-me" {
			log.Fatal("生产环境必须配置随机 AUTH_SECRET，禁止使用默认开发值")
		}
	}

	if cfg.MySQLAdminDSN != "" {
		dbName := getenv("MYSQL_DB", "ai_studio")
		dbUser := getenv("MYSQL_USER", "ai_studio")
		dbPass := getenv("MYSQL_PASSWORD", "ai_studio_pass")
		if err := db.Bootstrap(cfg.MySQLAdminDSN, dbName, dbUser, dbPass); err != nil {
			log.Printf("[bootstrap] 建库建账号跳过: %v", err)
		}
	}

	conn, err := db.Open(cfg.MySQLDSN)
	if err != nil {
		log.Fatalf("MySQL 连接失败，请确认 MySQL80 服务已启动且 .env 中 MYSQL_DSN 正确: %v", err)
	}
	defer conn.Close()

	if cfg.AutoMigrate {
		if err := db.EnsureSchema(conn); err != nil {
			log.Fatalf("建表失败: %v", err)
		}
	}
	st := store.New(conn)
	seed.Ensure(context.Background(), st)
	if cfg.Production() {
		// 生产环境禁用 demo 演示账号，改用环境变量注入的首个管理员。
		if err := seed.EnsureAdminUser(context.Background(), st, cfg.AdminUsername, cfg.AdminPassword, cfg.SignupBonus); err != nil {
			log.Fatalf("生产管理员初始化失败: %v", err)
		}
	} else {
		seed.EnsureDemoUser(context.Background(), st, cfg.SignupBonus)
	}

	rdb := redis.NewClient(&redis.Options{Addr: cfg.RedisAddr, Password: cfg.RedisPassword, DB: cfg.RedisDB})
	pingCtx, cancelPing := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancelPing()
	if err := rdb.Ping(pingCtx).Err(); err != nil {
		log.Printf("Redis 连接失败（取消/队列功能会不可用），请确认 redis-server 已启动: %v", err)
	}

	m, err := media.New(cfg.StorageDir, cfg.PublicBase, cfg.FFmpegBin)
	if err != nil {
		log.Fatalf("初始化本地存储失败: %v", err)
	}
	reg := adapters.NewRegistry(cfg, m)
	hub := sse.NewHub()
	q := queue.New(rdb)
	lk := lock.New(rdb)
	svc := agent.New(st, reg)

	runCtx, stop := context.WithCancel(context.Background())
	defer stop()
	worker.New(st, q, reg, hub, lk).Start(runCtx)

	// 重启后把卡在 queued 的任务重新入队
	if queued, err := st.ListJobs(context.Background(), "", "queued", "", 200, 0); err == nil {
		for _, j := range queued {
			_ = q.Enqueue(context.Background(), j.ID)
		}
		if len(queued) > 0 {
			log.Printf("重新入队 %d 个排队任务", len(queued))
		}
	}

	r := api.Build(api.Deps{Cfg: cfg, Store: st, Reg: reg, Hub: hub, Queue: q, Agent: svc, Media: m, Locks: lk, Redis: rdb})
	srv := &http.Server{Addr: cfg.Addr(), Handler: r, ReadHeaderTimeout: 10 * time.Second}

	go func() {
		log.Printf("接口就绪: http://127.0.0.1:%d/api/health", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("HTTP 服务启动失败: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("收到退出信号，正在优雅关闭…")
	stop()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}

func getenv(k, def string) string {
	if v, ok := os.LookupEnv(k); ok && v != "" {
		return v
	}
	return def
}
