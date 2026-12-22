package config

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port       int
	Env        string
	PublicBase string

	MySQLDSN      string
	MySQLAdminDSN string
	AutoMigrate   bool

	RedisAddr     string
	RedisPassword string
	RedisDB       int

	StorageDir  string
	FFmpegBin   string
	FFprobeBin  string

	OpenAIAPIKey  string
	OpenAIBaseURL string
	ArkAPIKey     string
	ArkBaseURL    string
	KlingAK       string
	KlingSK       string
	KlingBaseURL  string
	ComfyBaseURL  string
	MockEnabled   bool

	// 文档 / 文本创作走 OpenAI Chat Completions 兼容协议，可单独配置，未配置时回落 OpenAI 那套
	LLMAPIKey  string
	LLMBaseURL string
	LLMModel   string

	// 账号与积分
	AuthSecret    string
	TokenTTLHours int
	SignupBonus   int64

	// 生产环境安全
	CORSOrigin    string // 生产模式 CORS 允许来源，空则回退为同源策略
	AdminUsername string // 生产模式首个管理员账号（替代 demo）
	AdminPassword string // 生产模式首个管理员密码（由部署脚本注入随机值）
}

// Production 是否为生产模式。
func (c *Config) Production() bool {
	return c.Env == "production" || c.Env == "prod"
}

func env(k, def string) string {
	if v, ok := os.LookupEnv(k); ok && strings.TrimSpace(v) != "" {
		return v
	}
	return def
}

func envInt(k string, def int) int {
	if v, ok := os.LookupEnv(k); ok && strings.TrimSpace(v) != "" {
		if n, err := strconv.Atoi(strings.TrimSpace(v)); err == nil {
			return n
		}
	}
	return def
}

func envBool(k string, def bool) bool {
	if v, ok := os.LookupEnv(k); ok {
		switch strings.ToLower(strings.TrimSpace(v)) {
		case "1", "true", "yes", "on":
			return true
		case "0", "false", "no", "off":
			return false
		}
	}
	return def
}

// Load 会依次尝试 backend/.env、项目根 .env，优先级由 godotenv 保证为「不覆盖已有环境变量」。
func Load() *Config {
	_ = godotenv.Load(".env")
	_ = godotenv.Load(filepath.Join("..", ".env"))

	c := &Config{
		Port:       envInt("APP_PORT", 8080),
		Env:        env("APP_ENV", "dev"),
		PublicBase: strings.TrimRight(env("APP_PUBLIC_BASE", "http://127.0.0.1:8080"), "/"),

		MySQLDSN:      env("MYSQL_DSN", "ai_studio:ai_studio_pass@tcp(127.0.0.1:3306)/ai_studio?parseTime=true&charset=utf8mb4&loc=Local"),
		MySQLAdminDSN: env("MYSQL_ADMIN_DSN", ""),
		AutoMigrate:   envBool("AUTO_MIGRATE", true),

		RedisAddr:     env("REDIS_ADDR", "127.0.0.1:6379"),
		RedisPassword: env("REDIS_PASSWORD", ""),
		RedisDB:       envInt("REDIS_DB", 0),

		StorageDir: env("STORAGE_DIR", "storage"),
		FFmpegBin:  env("FFMPEG_BIN", "ffmpeg"),
		FFprobeBin: env("FFPROBE_BIN", "ffprobe"),

		OpenAIAPIKey:  env("OPENAI_API_KEY", ""),
		OpenAIBaseURL: strings.TrimRight(env("OPENAI_BASE_URL", "https://api.openai.com/v1"), "/"),
		ArkAPIKey:     env("ARK_API_KEY", ""),
		ArkBaseURL:    strings.TrimRight(env("ARK_BASE_URL", "https://ark.cn-beijing.volces.com/api/v3"), "/"),
		KlingAK:       env("KLING_ACCESS_KEY", ""),
		KlingSK:       env("KLING_SECRET_KEY", ""),
		KlingBaseURL:  strings.TrimRight(env("KLING_BASE_URL", "https://api-beijing.klingai.com"), "/"),
		ComfyBaseURL:  strings.TrimRight(env("COMFYUI_BASE_URL", "http://127.0.0.1:8188"), "/"),
		MockEnabled:   envBool("MOCK_ENABLED", true),

		LLMAPIKey:  env("LLM_API_KEY", env("OPENAI_API_KEY", "")),
		LLMBaseURL: strings.TrimRight(env("LLM_BASE_URL", env("OPENAI_BASE_URL", "https://api.openai.com/v1")), "/"),
		LLMModel:   env("LLM_MODEL", "gpt-4o-mini"),

		AuthSecret:    env("AUTH_SECRET", "ai-studio-local-dev-secret-change-me"),
		TokenTTLHours: envInt("AUTH_TOKEN_TTL_HOURS", 168),
		SignupBonus:   int64(envInt("SIGNUP_BONUS_POINTS", 300)),

		CORSOrigin:    strings.TrimRight(env("CORS_ORIGIN", ""), "/"),
		AdminUsername: env("ADMIN_USERNAME", ""),
		AdminPassword: env("ADMIN_PASSWORD", ""),
	}
	if abs, err := filepath.Abs(c.StorageDir); err == nil {
		c.StorageDir = abs
	}
	return c
}

func (c *Config) Addr() string { return fmt.Sprintf(":%d", c.Port) }
