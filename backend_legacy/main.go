package main

import (
	"log"
	"os"

	"github.com/hibiken/asynq"

	"aistudio/backend/adapters"
	"aistudio/backend/api"
	"aistudio/backend/models"
	"aistudio/backend/pkg"
	"aistudio/backend/worker"
)

func main() {
	// 初始化数据库
	if err := pkg.InitDB(); err != nil {
		log.Fatalf("连接 MySQL 失败: %v", err)
	}
	// 自动迁移
	if err := pkg.DB.AutoMigrate(&models.AIModel{}, &models.AIProject{}, &models.AIJob{}, &models.AIAsset{}); err != nil {
		log.Fatalf("数据库迁移失败: %v", err)
	}
	seedModels()

	// 初始化 Redis
	if err := pkg.InitRedis(); err != nil {
		log.Fatalf("连接 Redis 失败: %v", err)
	}

	// 适配器注册表
	registry := adapters.NewRegistry()
	registry.Register(adapters.NewOpenAIAdapter())
	registry.Register(adapters.NewFluxAdapter())
	registry.Register(adapters.NewSeedanceAdapter())

	// SSE Hub
	hub := pkg.NewHub()

	// Asynq 客户端（生产者）
	client := asynq.NewClient(asynq.RedisClientOpt{
		Addr:     getEnv("REDIS_ADDR", "127.0.0.1:6379"),
		Password: os.Getenv("REDIS_PASSWORD"),
	})
	defer client.Close()

	// 后台启动 Worker（消费者）
	go startWorker(registry, hub)

	// 启动 HTTP 服务
	server := api.NewServer(registry, hub, client)
	r := server.Router()
	addr := getEnv("BACKEND_ADDR", ":8080")
	log.Printf("AI Studio 后端启动于 %s", addr)
	if err := r.Run(addr); err != nil {
		log.Fatalf("HTTP 服务启动失败: %v", err)
	}
}

// startWorker 启动异步任务消费者
func startWorker(registry *adapters.Registry, hub *pkg.Hub) {
	svc := worker.NewJobService()
	mux := asynq.NewServeMux()
	worker.RegisterTasks(mux, registry, svc, hub)

	srv := asynq.NewServer(
		asynq.RedisClientOpt{
			Addr:     getEnv("REDIS_ADDR", "127.0.0.1:6379"),
			Password: os.Getenv("REDIS_PASSWORD"),
		},
		asynq.Config{Concurrency: 4},
	)

	if err := srv.Run(mux); err != nil {
		log.Fatalf("Worker 启动失败: %v", err)
	}
}

// seedModels 预置模型数据（能力 JSON 由适配器实时提供，此处只存注册信息）
func seedModels() {
	var count int64
	pkg.DB.Model(&models.AIModel{}).Count(&count)
	if count > 0 {
		return
	}
	models := []models.AIModel{
		{Provider: "openai", TaskType: "image", DisplayName: "OpenAI DALL·E 3", CapabilitiesJSON: "{}", Enabled: true, SortOrder: 1},
		{Provider: "flux", TaskType: "image", DisplayName: "FLUX.1 [dev]", CapabilitiesJSON: "{}", Enabled: true, SortOrder: 2},
		{Provider: "seedance", TaskType: "video", DisplayName: "Seedance 视频生成", CapabilitiesJSON: "{}", Enabled: true, SortOrder: 3},
	}
	pkg.DB.Create(&models)
	log.Println("已预置模型注册数据")
}

func getEnv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}
