package lock

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"time"

	"github.com/redis/go-redis/v9"
)

// RedisLock 用于「取消」与「回调/轮询写库」之间的并发互斥。
type RedisLock struct {
	rdb *redis.Client
}

func New(rdb *redis.Client) *RedisLock { return &RedisLock{rdb: rdb} }

var unlockScript = redis.NewScript(`
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end`)

// TryLock 返回解锁函数；未拿到锁时 ok=false。
func (l *RedisLock) TryLock(ctx context.Context, key string, ttl time.Duration) (func(), bool) {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	token := hex.EncodeToString(b)
	ok, err := l.rdb.SetNX(ctx, key, token, ttl).Result()
	if err != nil || !ok {
		return nil, false
	}
	return func() {
		_, _ = unlockScript.Run(context.Background(), l.rdb, []string{key}, token).Result()
	}, true
}
