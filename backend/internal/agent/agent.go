package agent

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"aistudio/backend/internal/adapters"
	"aistudio/backend/internal/models"
	"aistudio/backend/internal/store"
)

// Service 负责意图路由、自动选模、Prompt 编译与分镜拆解。
type Service struct {
	store *store.Store
	reg   *adapters.Registry
}

func New(st *store.Store, reg *adapters.Registry) *Service {
	return &Service{store: st, reg: reg}
}

type Capabilities struct {
	Modes        []string      `json:"modes"`
	MaxRefImages int           `json:"max_ref_images"`
	Params       []ParamSpec   `json:"params"`
	Supports     map[string]bool `json:"supports"`
}

type ParamSpec struct {
	Key     string   `json:"key"`
	Label   string   `json:"label"`
	Type    string   `json:"type"`
	Default any      `json:"default"`
	Options []Option `json:"options,omitempty"`
	Min     *float64 `json:"min,omitempty"`
	Max     *float64 `json:"max,omitempty"`
	Step    *float64 `json:"step,omitempty"`
	Hint    string   `json:"hint,omitempty"`
}

type Option struct {
	Label string `json:"label"`
	Value any    `json:"value"`
}

func ParseCapabilities(raw string) Capabilities {
	var c Capabilities
	_ = json.Unmarshal([]byte(raw), &c)
	return c
}

// SelectModel：优先用户指定；否则按 task_type + mode 自动选最靠前且已启用的模型。
func (s *Service) SelectModel(ctx context.Context, taskType, mode, preferID string) (*models.Model, string, error) {
	if preferID != "" {
		m, err := s.store.GetModel(ctx, preferID)
		if err != nil {
			return nil, "", fmt.Errorf("指定模型不存在: %s", preferID)
		}
		if !m.Enabled {
			return nil, "", fmt.Errorf("模型 %s 已被禁用", m.DisplayName)
		}
		return m, "用户指定", nil
	}
	list, err := s.store.ListModels(ctx, taskType, true)
	if err != nil {
		return nil, "", err
	}
	var fallback *models.Model
	for i := range list {
		caps := ParseCapabilities(list[i].CapabilitiesJSON)
		if fallback == nil {
			fallback = &list[i]
		}
		if mode == "" {
			return &list[i], "按任务类型自动匹配", nil
		}
		for _, m := range caps.Modes {
			if m == mode {
				return &list[i], "按能力标签自动匹配 " + mode, nil
			}
		}
	}
	if fallback == nil {
		return nil, "", fmt.Errorf("没有可用的 %s 模型，请先在 ai_models 中注册", taskType)
	}
	return fallback, "无完全匹配，降级到默认模型", nil
}

var defaultNegative = "低分辨率, 模糊, 变形, 多余的手指, 文字水印, 杂乱构图"

// CompilePrompt 统一做风格拼接与负向提示词补全。
func CompilePrompt(prompt, style, negative string) (string, string) {
	p := strings.TrimSpace(prompt)
	if style != "" {
		p = p + "，画面风格：" + style
	}
	n := strings.TrimSpace(negative)
	if n == "" {
		n = defaultNegative
	}
	return p, n
}

type Shot struct {
	Index    int    `json:"index"`
	Title    string `json:"title"`
	Prompt   string `json:"prompt"`
	Duration int    `json:"duration"`
	ModelID  string `json:"model_id"`
	Ratio    string `json:"ratio"`
}

type Plan struct {
	TaskType string `json:"task_type"`
	ModelID  string `json:"model_id"`
	ModelName string `json:"model_name"`
	Reason   string `json:"reason"`
	Shots    []Shot `json:"shots"`
}

// Plan 把一段创作意图拆成分镜（规则版，可平滑替换为 LLM 分镜）。
func (s *Service) Plan(ctx context.Context, brief, taskType, style, ratio, preferID string, shotCount int) (*Plan, error) {
	if taskType == "" {
		taskType = "video"
	}
	if shotCount <= 0 || shotCount > 8 {
		shotCount = 4
	}
	model, reason, err := s.SelectModel(ctx, taskType, "t2v", preferID)
	if err != nil {
		return nil, err
	}
	fragments := splitSentences(brief)
	if len(fragments) == 0 {
		fragments = []string{brief}
	}
	shots := make([]Shot, 0, shotCount)
	for i := 0; i < shotCount; i++ {
		base := fragments[i%len(fragments)]
		p, _ := CompilePrompt(fmt.Sprintf("%s（镜头 %d：%s）", base, i+1, shotLabel(i)), style, "")
		shots = append(shots, Shot{
			Index:    i + 1,
			Title:    fmt.Sprintf("镜头 %d · %s", i+1, shotLabel(i)),
			Prompt:   p,
			Duration: 5,
			ModelID:  model.ID,
			Ratio:    ratio,
		})
	}
	return &Plan{TaskType: taskType, ModelID: model.ID, ModelName: model.DisplayName,
		Reason: reason, Shots: shots}, nil
}

func shotLabel(i int) string {
	labels := []string{"建立场景", "主体特写", "动作推进", "情绪转折", "细节补拍", "环境呼应", "高潮镜头", "收尾定格"}
	return labels[i%len(labels)]
}

func splitSentences(s string) []string {
	replacer := strings.NewReplacer("。", "|", "！", "|", "？", "|", "\n", "|", ";", "|", "；", "|")
	var out []string
	for _, part := range strings.Split(replacer.Replace(s), "|") {
		if p := strings.TrimSpace(part); p != "" {
			out = append(out, p)
		}
	}
	return out
}
