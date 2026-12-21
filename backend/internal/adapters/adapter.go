package adapters

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"aistudio/backend/internal/models"
)

const (
	UpQueued    = "queued"
	UpRunning   = "running"
	UpSucceeded = "succeeded"
	UpFailed    = "failed"
	UpBlocked   = "blocked"
)

type SubmitRequest struct {
	JobID          string
	Model          models.Model
	TaskType       string
	Prompt         string
	NegativePrompt string
	Params         map[string]any
	RefImages      []string
}

// Result 是抹平后的上游结果，业务层只认这一份结构。
type Result struct {
	ProviderRequestID string
	Status            string
	Progress          int
	ResultURLs        []string
	ThumbURL          string
	ErrorMsg          string
	Cost              float64
}

// Adapter 所有图片/视频厂商必须实现的统一接口。
type Adapter interface {
	Name() string
	Submit(ctx context.Context, req SubmitRequest) (*Result, error)
	Poll(ctx context.Context, job *models.Job, req SubmitRequest) (*Result, error)
	Cancel(ctx context.Context, job *models.Job) (bool, error)
}

var httpClient = &http.Client{Timeout: 5 * time.Minute}

func doJSON(ctx context.Context, method, url string, headers map[string]string, body any, out any) error {
	var reader io.Reader
	if body != nil {
		buf, err := json.Marshal(body)
		if err != nil {
			return err
		}
		reader = bytes.NewReader(buf)
	}
	req, err := http.NewRequestWithContext(ctx, method, url, reader)
	if err != nil {
		return err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		return err
	}
	if resp.StatusCode >= 300 {
		return fmt.Errorf("%s %s 返回 %d: %s", method, url, resp.StatusCode, truncate(string(raw), 800))
	}
	if out != nil {
		if err := json.Unmarshal(raw, out); err != nil {
			return fmt.Errorf("解析上游响应失败: %v, body=%s", err, truncate(string(raw), 500))
		}
	}
	return nil
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "..."
}

func authBearer(key string) map[string]string {
	return map[string]string{"Authorization": "Bearer " + key}
}

// ---------- 参数读取工具（参数已由 API 层做白名单校验） ----------

func pStr(params map[string]any, key, def string) string {
	if v, ok := params[key]; ok {
		if s, ok := v.(string); ok && strings.TrimSpace(s) != "" {
			return s
		}
	}
	return def
}

func pInt(params map[string]any, key string, def int) int {
	switch v := params[key].(type) {
	case float64:
		return int(v)
	case int:
		return v
	case string:
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}

func pFloat(params map[string]any, key string, def float64) float64 {
	switch v := params[key].(type) {
	case float64:
		return v
	case string:
		if n, err := strconv.ParseFloat(v, 64); err == nil {
			return n
		}
	}
	return def
}

func pBool(params map[string]any, key string, def bool) bool {
	switch v := params[key].(type) {
	case bool:
		return v
	case string:
		return v == "true" || v == "1"
	}
	return def
}

// parseRatio 把 "16:9" 解析为像素尺寸。
func parseRatio(ratio string, longEdge int) (int, int) {
	parts := strings.Split(ratio, ":")
	if len(parts) != 2 {
		return longEdge, longEdge
	}
	w, err1 := strconv.Atoi(parts[0])
	h, err2 := strconv.Atoi(parts[1])
	if err1 != nil || err2 != nil || w <= 0 || h <= 0 {
		return longEdge, longEdge
	}
	if w >= h {
		return longEdge, int(float64(longEdge) * float64(h) / float64(w) / 2 * 2)
	}
	return int(float64(longEdge) * float64(w) / float64(h) / 2 * 2), longEdge
}

// extFromContentType 推断保存文件的后缀（参考图转存用）。
func extFromContentType(ct string) string {
	switch {
	case strings.Contains(ct, "png"):
		return ".png"
	case strings.Contains(ct, "webp"):
		return ".webp"
	case strings.Contains(ct, "jpeg"), strings.Contains(ct, "jpg"):
		return ".jpg"
	case strings.Contains(ct, "gif"):
		return ".gif"
	}
	return ".png"
}
