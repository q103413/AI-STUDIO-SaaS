package queue

import (
	"context"
	"time"

	"github.com/redis/go-redis/v9"
)

// Queue 是基于本地 Redis 的轻量队列，避免引入额外依赖（asynq 亦可替换）。
type Queue struct {
	rdb *redis.Client
	key string
}

func New(rdb *redis.Client) *Queue { return &Queue{rdb: rdb, key: "ai:jobs:queue"} }

func (q *Queue) Enqueue(ctx context.Context, jobID string) error {
	return q.rdb.LPush(ctx, q.key, jobID).Err()
}

// Dequeue 阻塞式取任务，超时返回空字符串（用于优雅响应 ctx 取消）。
func (q *Queue) Dequeue(ctx context.Context, timeout time.Duration) (string, error) {
	res, err := q.rdb.BRPop(ctx, timeout, q.key).Result()
	if err != nil {
		if err == redis.Nil {
			return "", nil
		}
		return "", err
	}
	if len(res) < 2 {
		return "", nil
	}
	return res[1], nil
}

func (q *Queue) Depth(ctx context.Context) int64 {
	return q.rdb.LLen(ctx, q.key).Val()
}
