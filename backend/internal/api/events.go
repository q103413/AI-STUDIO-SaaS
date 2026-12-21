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
		client := &sse.Client{ProjectID: c.Query("project_id"), Ch: make(chan sse.Event, 32)}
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
