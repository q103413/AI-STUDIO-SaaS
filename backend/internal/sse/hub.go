package sse

import (
	"encoding/json"
	"sync"
)

type Client struct {
	ProjectID string
	Ch        chan Event
}

// Hub 负责把任务状态变化推给前端的 EventSource，避免前端高频轮询。
type Hub struct {
	mu      sync.RWMutex
	clients map[*Client]struct{}
}

func NewHub() *Hub { return &Hub{clients: make(map[*Client]struct{})} }

func (h *Hub) Add(c *Client) {
	h.mu.Lock()
	h.clients[c] = struct{}{}
	h.mu.Unlock()
}

func (h *Hub) Remove(c *Client) {
	h.mu.Lock()
	if _, ok := h.clients[c]; ok {
		delete(h.clients, c)
		close(c.Ch)
	}
	h.mu.Unlock()
}

func (h *Hub) Broadcast(event string, data any, projectID string) {
	payload, err := json.Marshal(data)
	if err != nil {
		return
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	for c := range h.clients {
		if c.ProjectID != "" && projectID != "" && c.ProjectID != projectID {
			continue
		}
		select {
		case c.Ch <- Event{Name: event, Data: string(payload)}:
		default:
			// 慢客户端直接丢弃本次事件，前端重连时会做一次全量对齐。
		}
	}
}

type Event struct {
	Name string
	Data string
}
