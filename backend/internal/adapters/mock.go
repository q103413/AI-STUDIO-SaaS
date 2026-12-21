package adapters

import (
	"context"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"math"
	"math/rand"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"aistudio/backend/internal/media"
	"aistudio/backend/internal/models"
)

// MockAdapter 让整套链路（队列 / 状态机 / SSE / 前端）在没有第三方 Key 时也能跑通。
type MockAdapter struct {
	m    *media.Media
	mu   sync.Mutex
	jobs map[string]*mockEntry
}

type mockEntry struct {
	started  time.Time
	taskType string
	result   *Result
}

func NewMockAdapter(m *media.Media) *MockAdapter {
	return &MockAdapter{m: m, jobs: map[string]*mockEntry{}}
}

func (a *MockAdapter) Name() string { return "mock" }

func (a *MockAdapter) Submit(ctx context.Context, req SubmitRequest) (*Result, error) {
	ratio := pStr(req.Params, "ratio", "1:1")
	var res *Result
	var err error

	if req.TaskType == "video" {
		res, err = a.renderVideo(ctx, req, ratio)
	} else if req.TaskType == "doc" {
		res, err = a.renderDoc(ctx, req)
	} else {
		res, err = a.renderImage(ctx, req, ratio)
	}
	if err != nil {
		return nil, err
	}
	res.ProviderRequestID = "mock-" + req.JobID
	res.Status = UpRunning
	res.Progress = 5

	a.mu.Lock()
	a.jobs[req.JobID] = &mockEntry{started: time.Now(), taskType: req.TaskType, result: res}
	a.mu.Unlock()
	return res, nil
}

func (a *MockAdapter) Poll(ctx context.Context, job *models.Job, req SubmitRequest) (*Result, error) {
	a.mu.Lock()
	entry, ok := a.jobs[job.ID]
	a.mu.Unlock()
	if !ok {
		// 进程重启后丢失内存态：直接把任务判为成功（产物已落盘）或失败。
		return &Result{Status: UpFailed, ErrorMsg: "本地模拟任务状态已丢失（后端重启过），请重新生成"}, nil
	}
	elapsed := time.Since(entry.started)
	total := 3 * time.Second
	if entry.taskType == "video" {
		total = 6 * time.Second
	}
	if entry.taskType == "doc" {
		total = 3 * time.Second
	}
	if elapsed < total {
		p := int(float64(elapsed) / float64(total) * 90)
		if p < 10 {
			p = 10
		}
		return &Result{Status: UpRunning, Progress: p, ProviderRequestID: entry.result.ProviderRequestID}, nil
	}
	out := *entry.result
	out.Status = UpSucceeded
	out.Progress = 100
	return &out, nil
}

func (a *MockAdapter) Cancel(ctx context.Context, job *models.Job) (bool, error) {
	a.mu.Lock()
	delete(a.jobs, job.ID)
	a.mu.Unlock()
	return true, nil
}

func (a *MockAdapter) renderImage(ctx context.Context, req SubmitRequest, ratio string) (*Result, error) {
	w, h := parseRatio(ratio, 1024)
	img := image.NewRGBA(image.Rect(0, 0, w, h))

	// 用任务 ID 做种子，保证同一任务产出稳定。
	seed := int64(0)
	for _, c := range req.JobID {
		seed = seed*31 + int64(c)
	}
	rng := rand.New(rand.NewSource(seed))

	hue := rng.Float64() * 360
	c1 := hsv(hue, 0.65, 0.95)
	c2 := hsv(math.Mod(hue+55, 360), 0.75, 0.55)
	c3 := hsv(math.Mod(hue+180, 360), 0.55, 0.85)

	for y := 0; y < h; y++ {
		ty := float64(y) / float64(h)
		for x := 0; x < w; x++ {
			tx := float64(x) / float64(w)
			// 对角渐变 + 轻微噪点，近似「AI 出图」的层次感
			t := (tx*0.6 + ty*0.4)
			r := lerp(c1.R, c2.R, t)
			g := lerp(c1.G, c2.G, t)
			b := lerp(c1.B, c2.B, t)
			n := (rng.Float64() - 0.5) * 8
			img.Set(x, y, color.RGBA{clamp(r + n), clamp(g + n), clamp(b + n), 255})
		}
	}
	// 光斑
	for i := 0; i < 5; i++ {
		cx := rng.Intn(w)
		cy := rng.Intn(h)
		rad := w/8 + rng.Intn(w/6)
		blendCircle(img, cx, cy, rad, c3, 0.18)
	}
	// 网格线，模拟构图参考
	step := w / 6
	for x := step; x < w; x += step {
		for y := 0; y < h; y++ {
			blendPixel(img, x, y, color.RGBA{255, 255, 255, 255}, 0.06)
		}
	}
	for y := step; y < h; y += step {
		for x := 0; x < w; x++ {
			blendPixel(img, x, y, color.RGBA{255, 255, 255, 255}, 0.06)
		}
	}

	tmp := filepath.Join(a.m.Dir, "out", fmt.Sprintf("mock-%d.png", time.Now().UnixNano()))
	if err := os.MkdirAll(filepath.Dir(tmp), 0o755); err != nil {
		return nil, err
	}
	f, err := os.Create(tmp)
	if err != nil {
		return nil, err
	}
	if err := png.Encode(f, img); err != nil {
		f.Close()
		return nil, err
	}
	f.Close()

	data, err := os.ReadFile(tmp)
	if err != nil {
		return nil, err
	}
	_, url, err := a.m.SaveData("out", data, ".png")
	if err != nil {
		return nil, err
	}
	_ = os.Remove(tmp)
	return &Result{ResultURLs: []string{url}}, nil
}

func (a *MockAdapter) renderVideo(ctx context.Context, req SubmitRequest, ratio string) (*Result, error) {
	w, h := parseRatio(ratio, 1280)
	abs := filepath.Join(a.m.Dir, "out", fmt.Sprintf("mock-%d.mp4", time.Now().UnixNano()))
	if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
		return nil, err
	}
	src := fmt.Sprintf("testsrc2=size=%dx%d:rate=24:duration=4", w, h)
	cmd := exec.CommandContext(ctx, a.m.FFmpegBin, "-y", "-f", "lavfi", "-i", src,
		"-vf", "hue=h=t*120,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast",
		"-movflags", "+faststart", abs)
	if out, err := cmd.CombinedOutput(); err != nil {
		return nil, fmt.Errorf("本地 mock 视频渲染失败（检查 ffmpeg 是否在 PATH）: %v %s", err, truncate(string(out), 400))
	}
	data, err := os.ReadFile(abs)
	if err != nil {
		return nil, err
	}
	_, url, err := a.m.SaveData("out", data, ".mp4")
	if err != nil {
		return nil, err
	}
	thumb, _ := a.m.VideoThumb(ctx, abs)
	_ = os.Remove(abs)
	return &Result{ResultURLs: []string{url}, ThumbURL: thumb}, nil
}

// renderDoc 生成本地模拟文档：按提示词里的行业关键词切换骨架，产物是可直接打开的 Markdown。
func (a *MockAdapter) renderDoc(ctx context.Context, req SubmitRequest) (*Result, error) {
	prompt := strings.TrimSpace(req.Prompt)
	title := prompt
	if title == "" {
		title = "未命名文档"
	}
	if len([]rune(title)) > 28 {
		title = string([]rune(title)[:28]) + "…"
	}
	length := pStr(req.Params, "length", "standard")
	tone := pStr(req.Params, "tone", "专业")
	audience := pStr(req.Params, "audience", "通用读者")
	format := pStr(req.Params, "format", "markdown")

	kind, sections := docSkeleton(prompt)
	var b strings.Builder
	b.WriteString("# " + title + "\n\n")
	b.WriteString("> 本文档由**本地模拟文档引擎**生成，用于验证「提交 → 队列 → 落盘 → 资产库 → 预览」整条链路；\n")
	b.WriteString("> 在 .env 填好 `LLM_API_KEY`（或 `OPENAI_API_KEY`）并切换到「文档生成 · LLM」即可拿到真实成稿。\n\n")
	b.WriteString("**体裁**：" + kind + "　**语气**：" + tone + "　**目标读者**：" + audience + "　**篇幅**：" + length + "\n\n")
	if format == "outline" {
		b.WriteString("## 结构大纲\n\n")
		for i, s := range sections {
			b.WriteString(fmt.Sprintf("%d. **%s** —— 用 2–3 句话讲清楚这一节的结论与依据。\n", i+1, s))
		}
	} else {
		for _, s := range sections {
			b.WriteString("## " + s + "\n\n")
			b.WriteString("围绕「" + title + "」，这一节先给结论，再给依据：\n\n")
			b.WriteString("- 关键判断：把最重要的那句话放在第一行，方便快速浏览\n")
			b.WriteString("- 支撑信息：给出口径、来源或可复现的步骤\n")
			b.WriteString("- 风险提示：说清楚什么情况下这个结论会失效\n\n")
		}
		b.WriteString("## 关键信息一览\n\n")
		b.WriteString("| 维度 | 说明 | 建议 |\n| --- | --- | --- |\n")
		b.WriteString("| 目标 | 用一句话概括这次要达成什么 | 可量化、可验收 |\n")
		b.WriteString("| 受众 | " + audience + " | 术语密度按受众调整 |\n")
		b.WriteString("| 交付物 | " + kind + "（Markdown） | 可直接二次编辑 |\n")
		b.WriteString("| 下一步 | 复核数据口径、补齐素材 | 48 小时内定稿 |\n\n")
		b.WriteString("## 可执行建议\n\n")
		b.WriteString("1. 先定结论页：把最想让读者记住的一句话写死，再展开论证。\n")
		b.WriteString("2. 数据必须有口径：时间范围、样本、计算方式三件套缺一不可。\n")
		b.WriteString("3. 留出二次编辑空间：标题层级不超过三级，段落不超过 4 行。\n")
	}
	data := []byte(b.String())
	_, url, err := a.m.SaveData("out", data, ".md")
	if err != nil {
		return nil, err
	}
	return &Result{ResultURLs: []string{url}}, nil
}

// docSkeleton 根据提示词猜行业，给出更像真实文档的章节骨架。
func docSkeleton(prompt string) (string, []string) {
	switch {
	case strings.Contains(prompt, "电商") || strings.Contains(prompt, "商品") || strings.Contains(prompt, "卖点"):
		return "电商详情页文案", []string{"用户痛点与购买动机", "核心卖点拆解", "使用场景与人群", "对比竞品的差异", "价格锚点与促销话术"}
	case strings.Contains(prompt, "萌宠") || strings.Contains(prompt, "宠物") || strings.Contains(prompt, "猫") || strings.Contains(prompt, "狗"):
		return "萌宠内容脚本", []string{"角色设定与性格", "剧情钩子（前 3 秒）", "分镜与台词", "结尾互动引导"}
	case strings.Contains(prompt, "股") || strings.Contains(prompt, "财经") || strings.Contains(prompt, "投资") || strings.Contains(prompt, "行情"):
		return "财经解读简报", []string{"结论先行", "盘面与资金面", "关键变量与风险", "观察清单"}
	case strings.Contains(prompt, "音乐") || strings.Contains(prompt, "歌") || strings.Contains(prompt, "专辑"):
		return "音乐企划案", []string{"企划概念", "曲风与编曲方向", "歌词主题", "视觉与发行节奏"}
	case strings.Contains(prompt, "漫剧") || strings.Contains(prompt, "漫画") || strings.Contains(prompt, "分镜"):
		return "漫剧分镜脚本", []string{"世界观与人物", "本集冲突", "分镜表（画面/台词/音效）", "结尾钩子"}
	case strings.Contains(prompt, "周报") || strings.Contains(prompt, "汇报") || strings.Contains(prompt, "总结"):
		return "工作汇报", []string{"本期结论", "关键进展", "问题与风险", "下期计划"}
	case strings.Contains(prompt, "合同") || strings.Contains(prompt, "条款") || strings.Contains(prompt, "协议"):
		return "合同要点说明", []string{"主体与标的", "价款与支付", "交付与验收", "违约与争议解决"}
	}
	return "内容创作文档", []string{"背景与目标", "核心内容", "细节展开", "结论与行动项"}
}

func hsv(h, s, v float64) color.RGBA {	c := v * s
	x := c * (1 - math.Abs(math.Mod(h/60, 2)-1))
	m := v - c
	var r, g, b float64
	switch {
	case h < 60:
		r, g, b = c, x, 0
	case h < 120:
		r, g, b = x, c, 0
	case h < 180:
		r, g, b = 0, c, x
	case h < 240:
		r, g, b = 0, x, c
	case h < 300:
		r, g, b = x, 0, c
	default:
		r, g, b = c, 0, x
	}
	return color.RGBA{clamp((r + m) * 255), clamp((g + m) * 255), clamp((b + m) * 255), 255}
}

func clamp(f float64) uint8 {
	if f < 0 {
		return 0
	}
	if f > 255 {
		return 255
	}
	return uint8(f)
}

func lerp(a uint8, b uint8, t float64) float64 {
	return float64(a) + (float64(b)-float64(a))*t
}

func blendPixel(img *image.RGBA, x, y int, c color.RGBA, alpha float64) {
	if !(image.Point{x, y}).In(img.Rect) {
		return
	}
	old := img.RGBAAt(x, y)
	img.SetRGBA(x, y, color.RGBA{
		clamp(float64(old.R)*(1-alpha) + float64(c.R)*alpha),
		clamp(float64(old.G)*(1-alpha) + float64(c.G)*alpha),
		clamp(float64(old.B)*(1-alpha) + float64(c.B)*alpha),
		255,
	})
}

func blendCircle(img *image.RGBA, cx, cy, rad int, c color.RGBA, alpha float64) {
	for y := cy - rad; y <= cy+rad; y++ {
		for x := cx - rad; x <= cx+rad; x++ {
			dx := float64(x - cx)
			dy := float64(y - cy)
			d := math.Sqrt(dx*dx + dy*dy)
			if d > float64(rad) {
				continue
			}
			a := alpha * (1 - d/float64(rad))
			blendPixel(img, x, y, c, a)
		}
	}
}
