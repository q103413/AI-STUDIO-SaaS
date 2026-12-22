package api

import (
	"fmt"
	"net/http"
	"time"

	"aistudio/backend/internal/sse"

	"github.com/gin-gonic/gin"
)

// eventsHandler 提供 SSE 实时推送，前端不轮询全量列表。
func eventsHandler(d Deps) gin.HandlerFunc {
	return func(c *gin.Context) {
		pid := c.Query("project_id")
		// 订阅指定项目时校验归属，防止越权订阅他人项目事件。
		if pid != "" {
			owner, err := d.Store.ProjectOwnerID(c.Request.Context(), pid)
			if err != nil {
				fail(c, http.StatusNotFound, "项目不存在")
				return
			}
			if owner != currentUserID(c) {
				fail(c, http.StatusForbidden, "无权订阅该项目")
				return
			}
		}
		client := &sse.Client{ProjectID: pid, Ch: make(chan sse.Event, 32)}
		d.Hub.Add(client)
		defer d.Hub.Remove(client)

		c.Writer.Header().Set("Content-Type", "text/event-stream")
		c.Writer.Header().Set("Cache-Control", "no-cache, no-transform")
		c.Writer.Header().Set("Connection", "keep-alive")
		c.Writer.Header().Set("X-Accel-Buffering", "no") // Nginx 必须关闭缓冲
		c.Writer.WriteHeader(http.StatusOK)

		flusher, ok := c.Writer.(http.Flusher)
		if !ok {
			return
		}
		fmt.Fprintf(c.Writer, "event: ready\ndata: {\"ok\":true}\n\n")
		flusher.Flush()

		heartbeat := time.NewTicker(15 * time.Second)
		defer heartbeat.Stop()

		for {
			select {
			case <-c.Request.Context().Done():
				return
			case <-heartbeat.C:
				fmt.Fprintf(c.Writer, ": ping\n\n")
				flusher.Flush()
			case ev, open := <-client.Ch:
				if !open {
					return
				}
				fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", ev.Name, ev.Data)
				flusher.Flush()
			}
		}
	}
}
