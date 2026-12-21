package adapters

import (
	"context"
	"fmt"
	"strings"

	"aistudio/backend/internal/config"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/models"
)

// LLMAdapter 负责「文档 / 文案」类生成：走 OpenAI Chat Completions 兼容协议，
// 因此填 OPENAI_API_KEY（或 LLM_API_KEY）即可对接官方、兼容网关、DeepSeek、通义等任意同协议服务。
type LLMAdapter struct {
	cfg *config.Config
	m   *media.Media
}

func NewLLMAdapter(cfg *config.Config, m *media.Media) *LLMAdapter {
	return &LLMAdapter{cfg: cfg, m: m}
}

func (a *LLMAdapter) Name() string { return "llm" }

const docSystemPrompt = `你是资深内容策划与编辑。请直接输出最终成稿的 Markdown 正文，不要任何解释、前言或"以下是"之类的客套。
结构要求：
1. 一个 # 一级标题
2. 一段 80 字以内的摘要（用 > 引用块）
3. 若干二级标题分节，正文用短段落 + 要点列表
4. 至少一个 Markdown 表格（对比、参数、清单任选其一）
5. 结尾给 3 条可执行建议
语言与文风跟随用户要求；没有说明时用简体中文、专业但不浮夸。`

func (a *LLMAdapter) Submit(ctx context.Context, req SubmitRequest) (*Result, error) {
	if strings.TrimSpace(a.cfg.LLMAPIKey) == "" {
		return nil, fmt.Errorf("文档模型未配置 Key：请在 .env 填 LLM_API_KEY（或 OPENAI_API_KEY）后重启后端")
	}
	format := pStr(req.Params, "format", "markdown")
	length := pStr(req.Params, "length", "standard")
	tone := pStr(req.Params, "tone", "专业")
	audience := pStr(req.Params, "audience", "通用读者")

	lengthHint := map[string]string{
		"short":    "篇幅约 600 字，抓重点，不铺陈。",
		"standard": "篇幅约 1200 字，结构完整，信息密度高。",
		"long":     "篇幅约 2500 字，分层展开，含案例与数据口径说明。",
	}[length]
	if lengthHint == "" {
		lengthHint = "篇幅约 1200 字。"
	}

	var b strings.Builder
	b.WriteString("【创作需求】\n")
	b.WriteString(strings.TrimSpace(req.Prompt))
	b.WriteString("\n\n【写作约束】\n")
	b.WriteString("- 语气：" + tone + "\n")
	b.WriteString("- 目标读者：" + audience + "\n")
	b.WriteString("- " + lengthHint + "\n")
	if format == "outline" {
		b.WriteString("- 只输出大纲（多级标题 + 每节一句话说明），不要成段正文\n")
	}
	if len(req.RefImages) > 0 {
		b.WriteString(fmt.Sprintf("- 已附带 %d 张参考素材，请按其主题组织内容\n", len(req.RefImages)))
	}

	model := a.cfg.LLMModel
	if strings.TrimSpace(req.Model.UpstreamModel) != "" {
		model = req.Model.UpstreamModel
	}

	payload := map[string]any{
		"model": model,
		"messages": []map[string]string{
			{"role": "system", "content": docSystemPrompt},
			{"role": "user", "content": b.String()},
		},
		"temperature": 0.7,
	}
	var resp struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
		Usage struct {
			TotalTokens int `json:"total_tokens"`
		} `json:"usage"`
	}
	if err := doJSON(ctx, "POST", a.cfg.LLMBaseURL+"/chat/completions",
		authBearer(a.cfg.LLMAPIKey), payload, &resp); err != nil {
		return nil, err
	}
	if len(resp.Choices) == 0 || strings.TrimSpace(resp.Choices[0].Message.Content) == "" {
		return nil, fmt.Errorf("上游返回空文档")
	}
	content := strings.TrimSpace(resp.Choices[0].Message.Content)

	data := []byte(content)
	_, url, err := a.m.SaveData("out", data, ".md")
	if err != nil {
		return nil, err
	}
	return &Result{
		ProviderRequestID: "llm-" + req.JobID,
		Status:            UpSucceeded,
		Progress:          100,
		ResultURLs:        []string{url},
		Cost:              float64(resp.Usage.TotalTokens) / 1000 * 0.002,
	}, nil
}

// 文档是一次性同步产出，没有后端任务需要轮询。
func (a *LLMAdapter) Poll(ctx context.Context, job *models.Job, req SubmitRequest) (*Result, error) {
	return &Result{Status: UpSucceeded, Progress: 100}, nil
}

func (a *LLMAdapter) Cancel(ctx context.Context, job *models.Job) (bool, error) {
	return false, nil
}
