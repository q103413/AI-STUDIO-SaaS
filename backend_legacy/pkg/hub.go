package pkg

import (
	"sync"
)

// Event 推送给前端的 SSE 事件
type Event struct {
	Type string      `json:"type"` // job_update / job_created / job_canceled ...
	Data interface{} `json:"data"`
}

// Hub SSE 事件广播中心
type Hub struct {
	mu      sync.RWMutex
	clients map[chan Event]struct{}
}

func NewHub() *Hub {
	return &Hub{clients: make(map[chan Event]struct{})}
}

// Subscribe 注册一个客户端通道
func (h *Hub) Subscribe() chan Event {
	ch := make(chan Event, 64)
	h.mu.Lock()
	h.clients[ch] = struct{}{}
	h.mu.Unlock()
	return ch
}

// Unsubscribe 注销客户端通道
func (h *Hub) Unsubscribe(ch chan Event) {
	h.mu.Lock()
	delete(h.clients, ch)
	close(ch)
	h.mu.Unlock()
}

// Broadcast 向所有客户端广播事件（非阻塞，慢客户端丢弃）
func (h *Hub) Broadcast(e Event) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	for ch := range h.clients {
		select {
		case ch <- e:
		default:
			// 客户端消费过慢，跳过
		}
	}
}
