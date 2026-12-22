package seed

import (
	"context"
	"encoding/json"
	"errors"
	"log"

	"aistudio/backend/internal/auth"
	"aistudio/backend/internal/models"
	"aistudio/backend/internal/store"
)

func opt(label string, value any) map[string]any {
	return map[string]any{"label": label, "value": value}
}

func pSelect(key, label string, def any, options ...map[string]any) map[string]any {
	return map[string]any{"key": key, "label": label, "type": "select", "default": def, "options": options}
}

func pNumber(key, label string, def, min, max, step float64) map[string]any {
	return map[string]any{"key": key, "label": label, "type": "number", "default": def,
		"min": min, "max": max, "step": step}
}

func pSlider(key, label string, def, min, max, step float64) map[string]any {
	return map[string]any{"key": key, "label": label, "type": "slider", "default": def,
		"min": min, "max": max, "step": step}
}

func pSwitch(key, label string, def bool) map[string]any {
	return map[string]any{"key": key, "label": label, "type": "switch", "default": def}
}

func capsJSON(modes []string, maxRef int, params []map[string]any, supports map[string]bool) string {
	m := map[string]any{
		"modes":          modes,
		"max_ref_images": maxRef,
		"params":         params,
		"supports":       supports,
	}
	b, _ := json.Marshal(m)
	return string(b)
}

var ratios = []map[string]any{
	opt("1:1 方图", "1:1"), opt("4:3 横图", "4:3"), opt("3:4 竖图", "3:4"),
	opt("16:9 宽屏", "16:9"), opt("9:16 手机竖屏", "9:16"), opt("21:9 电影感", "21:9"),
}

var imageSupports = map[string]bool{"negative_prompt": true, "seed": true, "batch": true}
var videoSupports = map[string]bool{"negative_prompt": true, "first_last_frame": true, "seed": false, "batch": false}
var docSupports = map[string]bool{"negative_prompt": false, "seed": false, "batch": true}

func DefaultModels() []models.Model {
	return []models.Model{
		{
			ID: "seedream-4", Provider: "ark", UpstreamModel: "doubao-seedream-4-0-250828",
			TaskType: "image", DisplayName: "Seedream 4.0",
			Description: "火山方舟旗舰图像模型，中文提示词友好，支持参考图编辑",
			CapabilitiesJSON: capsJSON([]string{"t2i", "i2i"}, 4, []map[string]any{
				pSelect("ratio", "画面比例", "1:1", ratios...),
				pSelect("size", "分辨率档位", "2K", opt("1K 快速", "1K"), opt("2K 标准", "2K"), opt("4K 高清", "4K")),
				pNumber("n", "生成数量", 1, 1, 4, 1),
			}, imageSupports),
			CostPerUnit: 0.2, Currency: "CNY", Enabled: true, SortOrder: 10,
		},
		{
			ID: "seedance-1-pro", Provider: "ark", UpstreamModel: "doubao-seedance-1-0-pro-250528",
			TaskType: "video", DisplayName: "Seedance 1.0 Pro",
			Description: "火山方舟视频生成，支持文生视频 / 图生视频 / 首尾帧",
			CapabilitiesJSON: capsJSON([]string{"t2v", "i2v", "first_last_frame"}, 2, []map[string]any{
				pSelect("ratio", "画面比例", "16:9", ratios...),
				pSelect("duration", "时长（秒）", 5, opt("5 秒", 5), opt("10 秒", 10)),
				pSwitch("watermark", "保留水印", false),
			}, videoSupports),
			CostPerUnit: 3.5, Currency: "CNY", Enabled: true, SortOrder: 20,
		},
		{
			ID: "gpt-image-1", Provider: "openai", UpstreamModel: "gpt-image-1",
			TaskType: "image", DisplayName: "GPT-Image-1",
			Description: "OpenAI Images 协议，可在 .env 改 BaseURL 指向任意兼容网关",
			CapabilitiesJSON: capsJSON([]string{"t2i", "i2i"}, 4, []map[string]any{
				pSelect("size", "输出尺寸", "1024x1024",
					opt("1024×1024 方图", "1024x1024"), opt("1536×1024 横图", "1536x1024"),
					opt("1024×1536 竖图", "1024x1536")),
				pNumber("n", "生成数量", 1, 1, 4, 1),
			}, imageSupports),
			CostPerUnit: 0.35, Currency: "CNY", Enabled: true, SortOrder: 30,
		},
		{
			ID: "flux-1.1-pro", Provider: "openai", UpstreamModel: "flux-1.1-pro",
			TaskType: "image", DisplayName: "FLUX 1.1 Pro",
			Description: "通过 OpenAI 兼容网关调用 FLUX，适合写实与商业质感",
			CapabilitiesJSON: capsJSON([]string{"t2i", "i2i"}, 2, []map[string]any{
				pSelect("ratio", "画面比例", "16:9", ratios...),
				pSelect("size", "输出尺寸", "1024x1024",
					opt("1024×1024", "1024x1024"), opt("1344×768", "1344x768"), opt("768×1344", "768x1344")),
				pNumber("n", "生成数量", 1, 1, 2, 1),
			}, imageSupports),
			CostPerUnit: 0.28, Currency: "CNY", Enabled: true, SortOrder: 40,
		},
		{
			ID: "kling-image-v2", Provider: "kling", UpstreamModel: "kling-v2",
			TaskType: "image", DisplayName: "可灵图像 v2",
			Description: "快手可灵图像，参考图一致性较强",
			CapabilitiesJSON: capsJSON([]string{"t2i", "i2i"}, 3, []map[string]any{
				pSelect("ratio", "画面比例", "1:1", ratios...),
				pSlider("image_fidelity", "参考图贴合度", 0.5, 0, 1, 0.05),
				pNumber("n", "生成数量", 1, 1, 4, 1),
			}, imageSupports),
			CostPerUnit: 0.25, Currency: "CNY", Enabled: true, SortOrder: 50,
		},
		{
			ID: "kling-video-v2", Provider: "kling", UpstreamModel: "kling-v2-master",
			TaskType: "video", DisplayName: "可灵视频 v2 Master",
			Description: "可灵视频生成，支持文生视频与图生视频",
			CapabilitiesJSON: capsJSON([]string{"t2v", "i2v"}, 1, []map[string]any{
				pSelect("mode", "生成模式", "std", opt("标准 std", "std"), opt("高品质 pro", "pro")),
				pSelect("ratio", "画面比例", "16:9", ratios...),
				pSelect("duration", "时长（秒）", 5, opt("5 秒", 5), opt("10 秒", 10)),
				pSlider("cfg_scale", "创意强度 cfg", 0.5, 0, 1, 0.05),
			}, videoSupports),
			CostPerUnit: 4.0, Currency: "CNY", Enabled: true, SortOrder: 60,
		},
		{
			ID: "comfy-local-sd", Provider: "comfyui", UpstreamModel: "sd15",
			TaskType: "image", DisplayName: "本地 ComfyUI · SD1.5",
			Description: "自建 ComfyUI（http://127.0.0.1:8188），完全离线可控",
			CapabilitiesJSON: capsJSON([]string{"t2i"}, 0, []map[string]any{
				pSelect("ratio", "画面比例", "1:1", ratios...),
				pNumber("long_edge", "长边像素", 1024, 512, 1536, 64),
				pNumber("steps", "采样步数", 28, 10, 60, 1),
				pSlider("cfg_scale", "CFG 引导", 7, 1, 15, 0.5),
				pSelect("sampler", "采样器", "euler",
					opt("euler", "euler"), opt("dpmpp_2m", "dpmpp_2m"), opt("ddim", "ddim")),
				pNumber("seed", "随机种子（0=随机）", 0, 0, 999999999, 1),
			}, imageSupports),
			CostPerUnit: 0, Currency: "CNY", Enabled: true, SortOrder: 70,
		},
		{
			ID: "mock-image", Provider: "mock", UpstreamModel: "mock-render",
			TaskType: "image", DisplayName: "本地模拟 · 图像引擎",
			Description: "不消耗任何额度，用于跑通全链路（队列 / SSE / 资产库）",
			CapabilitiesJSON: capsJSON([]string{"t2i", "i2i"}, 4, []map[string]any{
				pSelect("ratio", "画面比例", "1:1", ratios...),
				pNumber("n", "生成数量", 1, 1, 4, 1),
			}, imageSupports),
			CostPerUnit: 0, Currency: "CNY", Enabled: true, SortOrder: 900,
		},
		{
			ID: "mock-video", Provider: "mock", UpstreamModel: "mock-ffmpeg",
			TaskType: "video", DisplayName: "本地模拟 · 视频引擎",
			Description: "调用本机 ffmpeg 合成测试视频，验证抽帧与封面链路",
			CapabilitiesJSON: capsJSON([]string{"t2v", "i2v"}, 1, []map[string]any{
				pSelect("ratio", "画面比例", "16:9", ratios...),
				pSelect("duration", "时长（秒）", 4, opt("4 秒", 4)),
			}, videoSupports),
			CostPerUnit: 0, Currency: "CNY", Enabled: true, SortOrder: 910,
		},
		{
			ID: "llm-doc", Provider: "llm", UpstreamModel: "",
			TaskType: "doc", DisplayName: "文档生成 · LLM",
			Description: "走 OpenAI Chat Completions 兼容协议，输出结构化 Markdown 成稿（电商文案 / 脚本 / 简报 / 分镜）",
			CapabilitiesJSON: capsJSON([]string{"t2d"}, 0, []map[string]any{
				pSelect("format", "产出形态", "markdown",
					opt("完整成稿", "markdown"), opt("只要大纲", "outline")),
				pSelect("length", "篇幅", "standard",
					opt("短（约 600 字）", "short"), opt("标准（约 1200 字）", "standard"), opt("长（约 2500 字）", "long")),
				pSelect("tone", "语气", "专业",
					opt("专业", "专业"), opt("轻松种草", "轻松种草"), opt("口语化", "口语化"),
					opt("沉稳克制", "沉稳克制"), opt("热血燃向", "热血燃向")),
				pSelect("audience", "目标读者", "通用读者",
					opt("通用读者", "通用读者"), opt("潜在买家", "潜在买家"), opt("创作者同行", "创作者同行"),
					opt("投资 / 决策者", "投资 / 决策者")),
			}, docSupports),
			CostPerUnit: 0.02, Currency: "CNY", Enabled: true, SortOrder: 800,
		},
		{
			ID: "mock-doc", Provider: "mock", UpstreamModel: "mock-writer",
			TaskType: "doc", DisplayName: "本地模拟 · 文档引擎",
			Description: "免 Key 生成结构化 Markdown 骨架，用于跑通文档链路与预览",
			CapabilitiesJSON: capsJSON([]string{"t2d"}, 0, []map[string]any{
				pSelect("format", "产出形态", "markdown",
					opt("完整成稿", "markdown"), opt("只要大纲", "outline")),
				pSelect("length", "篇幅", "standard",
					opt("短（约 600 字）", "short"), opt("标准（约 1200 字）", "standard"), opt("长（约 2500 字）", "long")),
				pSelect("tone", "语气", "专业",
					opt("专业", "专业"), opt("轻松种草", "轻松种草"), opt("口语化", "口语化")),
				pSelect("audience", "目标读者", "通用读者",
					opt("通用读者", "通用读者"), opt("潜在买家", "潜在买家"), opt("创作者同行", "创作者同行")),
			}, docSupports),
			CostPerUnit: 0, Currency: "CNY", Enabled: true, SortOrder: 920,
		},
	}
}

// Ensure 幂等写入默认模型注册表：只补缺失的模型，已存在的不覆盖，
// 这样后台改过的名称 / 单价 / 启用状态不会在重启后被种子还原。
func Ensure(ctx context.Context, st *store.Store) {
	for _, m := range DefaultModels() {
		if _, err := st.GetModel(ctx, m.ID); err == nil {
			continue
		}
		if err := st.UpsertModel(ctx, m); err != nil {
			log.Printf("[seed] 写入模型 %s 失败: %v", m.ID, err)
		}
	}
}

// DemoUsername / DemoPassword 是本地演示账号，ID 固定为 local-user，
// 用于承接添加账号体系之前的历史项目 / 任务 / 资产。
const (
	DemoUserID   = "local-user"
	DemoUsername = "demo"
	DemoPassword = "demo123456"
)

// EnsureDemoUser 幂等创建演示账号（已存在则确保它是管理员）。
func EnsureDemoUser(ctx context.Context, st *store.Store, bonus int64) {
	if u, err := st.GetUserByID(ctx, DemoUserID); err == nil {
		if u.Role != "admin" {
			role := "admin"
			_ = st.UpdateUserProfile(ctx, u.ID, nil, nil, &role, nil)
			log.Printf("[seed] 已将演示账号 %s 提升为管理员", DemoUsername)
		}
		return
	}
	if u, _, err := st.GetUserByUsername(ctx, DemoUsername); err == nil {
		if u.Role != "admin" {
			role := "admin"
			_ = st.UpdateUserProfile(ctx, u.ID, nil, nil, &role, nil)
		}
		return
	}
	hash, err := auth.HashPassword(DemoPassword)
	if err != nil {
		log.Printf("[seed] 演示账号密码加密失败: %v", err)
		return
	}
	if _, err := st.CreateUserWithID(ctx, DemoUserID, DemoUsername, "", "演示用户", hash, bonus); err != nil {
		log.Printf("[seed] 创建演示账号失败: %v", err)
		return
	}
	role := "admin"
	_ = st.UpdateUserProfile(ctx, DemoUserID, nil, nil, &role, nil)
	log.Printf("[seed] 已创建演示账号 %s / %s（管理员，初始 %d 积分）", DemoUsername, DemoPassword, bonus)
}

// EnsureAdminUser 生产环境专用：用环境变量 ADMIN_USERNAME / ADMIN_PASSWORD 幂等创建管理员。
// 生产环境严禁创建 demo 演示账号；管理员密码由部署脚本注入随机值，不在代码或仓库中出现。
func EnsureAdminUser(ctx context.Context, st *store.Store, username, password string, bonus int64) error {
	if username == "" || password == "" {
		return errors.New("生产环境必须配置 ADMIN_USERNAME 与 ADMIN_PASSWORD")
	}
	if len(password) < 8 {
		return errors.New("生产环境 ADMIN_PASSWORD 至少 8 位")
	}
	if u, _, err := st.GetUserByUsername(ctx, username); err == nil {
		if u.Role != "admin" {
			role := "admin"
			_ = st.UpdateUserProfile(ctx, u.ID, nil, nil, &role, nil)
		}
		return nil
	}
	hash, err := auth.HashPassword(password)
	if err != nil {
		return err
	}
	if _, err := st.CreateUser(ctx, username, "", username, hash, bonus); err != nil {
		return err
	}
	u, _, err := st.GetUserByUsername(ctx, username)
	if err != nil {
		return err
	}
	role := "admin"
	_ = st.UpdateUserProfile(ctx, u.ID, nil, nil, &role, nil)
	log.Printf("[seed] 已创建生产管理员账号 %s", username)
	return nil
}
