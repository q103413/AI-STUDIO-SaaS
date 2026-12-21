package agent

// Agent 层：意图路由、分镜拆解、Prompt Compiler、自动选模。
// 该层只调用 adapters.Registry 与 JobService，不得直接调用第三方 SDK。

// Intent 用户意图
type Intent struct {
	Mode    string   `json:"mode"`    // free / storyboard（自由创作 / Agent 分镜）
	TaskType string  `json:"task_type"` // image / video
	Keywords []string `json:"keywords"` // 提取的关键词
}

// Storyboard 分镜（Agent 分镜模式）
type Storyboard struct {
	Scenes []Scene `json:"scenes"`
}

// Scene 单个分镜
type Scene struct {
	Index       int      `json:"index"`
	Description string   `json:"description"`
	Prompt      string   `json:"prompt"`
	RefImages   []string `json:"ref_images,omitempty"`
}

// PromptCompiler Prompt 编译器：把自然语言意图编译为结构化提示词
type PromptCompiler struct{}

func NewPromptCompiler() *PromptCompiler { return &PromptCompiler{} }

// Compile 将用户输入编译为 prompt（当前为透传，后续可接入 LLM 增强）
func (p *PromptCompiler) Compile(intent Intent, raw string) string {
	return raw
}

// AutoSelectModel 根据意图自动选模（当前为简单规则，后续可接入策略）
type AutoSelectModel struct{}

func (a *AutoSelectModel) Select(intent Intent) string {
	if intent.TaskType == "video" {
		return "seedance"
	}
	// 含"写实/照片/真实"关键词倾向 flux，否则 openai
	for _, kw := range intent.Keywords {
		if kw == "写实" || kw == "照片" || kw == "真实" {
			return "flux"
		}
	}
	return "openai"
}
