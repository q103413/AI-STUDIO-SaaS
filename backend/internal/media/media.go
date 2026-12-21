package media

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// Media 负责本地对象存储（对外仍以 URL 契约交付，禁止把 Base64 传进 Agent 上下文）。
type Media struct {
	Dir        string
	PublicBase string
	FFmpegBin  string
	HTTP       *http.Client
}

func New(dir, publicBase, ffmpegBin string) (*Media, error) {
	m := &Media{Dir: dir, PublicBase: strings.TrimRight(publicBase, "/"), FFmpegBin: ffmpegBin,
		HTTP: &http.Client{Timeout: 10 * time.Minute}}
	for _, sub := range []string{"out", "ref"} {
		if err := os.MkdirAll(filepath.Join(dir, sub), 0o755); err != nil {
			return nil, err
		}
	}
	return m, nil
}

func randName(ext string) string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%d-%s%s", time.Now().UnixMilli(), hex.EncodeToString(b), ext)
}

// SaveData 保存二进制内容，返回磁盘绝对路径与对外 URL。
func (m *Media) SaveData(sub string, data []byte, ext string) (absPath, url string, err error) {
	rel := filepath.Join(sub, time.Now().Format("2006-01"), randName(ext))
	absPath = filepath.Join(m.Dir, rel)
	if err = os.MkdirAll(filepath.Dir(absPath), 0o755); err != nil {
		return "", "", err
	}
	if err = os.WriteFile(absPath, data, 0o644); err != nil {
		return "", "", err
	}
	return absPath, m.URL(rel), nil
}

func (m *Media) URL(rel string) string {
	return m.PublicBase + "/media/" + strings.ReplaceAll(filepath.ToSlash(rel), "\\", "/")
}

// SaveRemote 下载远端产物到本地（同步图模型返回的临时 URL 必须转存，避免过期）。
func (m *Media) SaveRemote(ctx context.Context, remoteURL, sub string, ext string) (string, string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, remoteURL, nil)
	if err != nil {
		return "", "", err
	}
	resp, err := m.HTTP.Do(req)
	if err != nil {
		return "", "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return "", "", fmt.Errorf("下载产物失败: HTTP %d", resp.StatusCode)
	}
	if ext == "" {
		ext = guessExt(resp.Header.Get("Content-Type"))
	}
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", "", err
	}
	return m.SaveData(sub, data, ext)
}

func guessExt(contentType string) string {
	switch {
	case strings.Contains(contentType, "png"):
		return ".png"
	case strings.Contains(contentType, "webp"):
		return ".webp"
	case strings.Contains(contentType, "jpeg"), strings.Contains(contentType, "jpg"):
		return ".jpg"
	case strings.Contains(contentType, "mp4"):
		return ".mp4"
	case strings.Contains(contentType, "webm"):
		return ".webm"
	}
	return ".bin"
}

// VideoThumb 用本地 ffmpeg 抽帧做封面。
func (m *Media) VideoThumb(ctx context.Context, videoAbs string) (string, error) {
	thumbRel := filepath.Join("out", time.Now().Format("2006-01"), randName(".jpg"))
	thumbAbs := filepath.Join(m.Dir, thumbRel)
	if err := os.MkdirAll(filepath.Dir(thumbAbs), 0o755); err != nil {
		return "", err
	}
	cmd := exec.CommandContext(ctx, m.FFmpegBin, "-y", "-ss", "0.3", "-i", videoAbs,
		"-frames:v", "1", "-vf", "scale=640:-2", thumbAbs)
	if out, err := cmd.CombinedOutput(); err != nil {
		return "", fmt.Errorf("ffmpeg 抽帧失败: %v %s", err, strings.TrimSpace(string(out)))
	}
	return m.URL(thumbRel), nil
}

// CheckFFmpeg 启动时探测 ffmpeg 是否可用，便于前端提示环境状态。
func (m *Media) CheckFFmpeg() (string, bool) {
	cmd := exec.Command(m.FFmpegBin, "-version")
	out, err := cmd.Output()
	if err != nil {
		return "", false
	}
	line := strings.SplitN(string(out), "\n", 2)[0]
	return strings.TrimSpace(line), true
}
