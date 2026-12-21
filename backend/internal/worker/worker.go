package worker

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"time"

	"aistudio/backend/internal/adapters"
	"aistudio/backend/internal/lock"
	"aistudio/backend/internal/models"
	"aistudio/backend/internal/queue"
	"aistudio/backend/internal/sse"
	"aistudio/backend/internal/store"
)

type Worker struct {
	store     *store.Store
	q         *queue.Queue
	reg       *adapters.Registry
	hub       *sse.Hub
	locks     *lock.RedisLock
	parallel  int
}

func New(st *store.Store, q *queue.Queue, reg *adapters.Registry, hub *sse.Hub, lk *lock.RedisLock) *Worker {
	return &Worker{store: st, q: q, reg: reg, hub: hub, locks: lk, parallel: 3}
}

func (w *Worker) Start(ctx context.Context) {
	for i := 0; i < w.parallel; i++ {
		go w.consume(ctx, i)
	}
	go w.pollLoop(ctx)
	log.Printf("[worker] 已启动 %d 个消费者 + 轮询兜底", w.parallel)
}

func (w *Worker) consume(ctx context.Context, idx int) {
	for {
		select {
		case <-ctx.Done():
			return
		default:
		}
		jobID, err := w.q.Dequeue(ctx, 2*time.Second)
		if err != nil {
			log.Printf("[worker-%d] 取任务失败: %v", idx, err)
			time.Sleep(time.Second)
			continue
		}
		if jobID == "" {
			continue
		}
		func() {
			defer func() {
				if r := recover(); r != nil {
					log.Printf("[worker-%d] panic: %v", idx, r)
				}
			}()
			w.process(ctx, jobID)
		}()
	}
}

// process 负责把 queued 任务推进到 running（或直接拿到同步结果）。
func (w *Worker) process(ctx context.Context, jobID string) {
	job, err := w.store.GetJob(ctx, jobID)
	if err != nil {
		log.Printf("[worker] 任务 %s 读取失败: %v", jobID, err)
		return
	}
	if job.Status != models.StatusQueued {
		return // 可能已被用户取消
	}
	ok, err := w.store.MarkRunning(ctx, job.ID)
	if err != nil || !ok {
		if err != nil {
			log.Printf("[worker] 标记 running 失败: %v", err)
		}
		return
	}
	w.broadcastJob(ctx, job.ID)

	model, err := w.store.GetModel(ctx, job.ModelID)
	if err != nil {
		w.fail(ctx, job.ID, "模型不存在: "+job.ModelID)
		return
	}
	adapter, ok := w.reg.Get(job.Provider)
	if !ok {
		w.fail(ctx, job.ID, "没有可用的适配器: "+job.Provider)
		return
	}

	params := map[string]any{}
	_ = json.Unmarshal([]byte(job.ParamsJSON), &params)

	req := adapters.SubmitRequest{
		JobID:          job.ID,
		Model:          *model,
		TaskType:       job.TaskType,
		Prompt:         job.Prompt,
		NegativePrompt: job.NegativePrompt,
		Params:         params,
		RefImages:      job.RefImages,
	}

	res, err := adapter.Submit(ctx, req)
	if err != nil {
		w.fail(ctx, job.ID, "提交上游失败: "+err.Error())
		return
	}
	if res.ProviderRequestID != "" {
		_ = w.store.SetProviderRequestID(ctx, job.ID, res.ProviderRequestID)
	}
	switch res.Status {
	case adapters.UpSucceeded:
		w.finish(ctx, job, models.StatusSucceeded, res)
	case adapters.UpFailed:
		w.finish(ctx, job, models.StatusFailed, res)
	case adapters.UpBlocked:
		w.finish(ctx, job, models.StatusBlocked, res)
	default:
		w.applyProgress(ctx, job.ID, res.Progress)
		w.broadcastJob(ctx, job.ID)
	}
}

// pollLoop 是异步模型的轮询兜底：每 2 秒检查一次 running/canceling 任务。
func (w *Worker) pollLoop(ctx context.Context) {
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			jobs, err := w.store.ListPollableJobs(ctx, 50)
			if err != nil {
				log.Printf("[poll] 查询失败: %v", err)
				continue
			}
			for i := range jobs {
				w.pollOne(ctx, &jobs[i])
			}
		}
	}
}

func (w *Worker) pollOne(ctx context.Context, job *models.Job) {
	// 单任务加锁，避免与「取消接口」并发写库。
	unlock, ok := w.locks.TryLock(ctx, "job:lock:"+job.ID, 30*time.Second)
	if !ok {
		return
	}
	defer unlock()

	model, err := w.store.GetModel(ctx, job.ModelID)
	if err != nil {
		return
	}
	adapter, ok := w.reg.Get(job.Provider)
	if !ok {
		return
	}
	params := map[string]any{}
	_ = json.Unmarshal([]byte(job.ParamsJSON), &params)
	req := adapters.SubmitRequest{
		JobID: job.ID, Model: *model, TaskType: job.TaskType, Prompt: job.Prompt,
		NegativePrompt: job.NegativePrompt, Params: params, RefImages: job.RefImages,
	}

	if job.Status == models.StatusCanceling {
		// 正在取消的任务不再消费结果，尽力通知上游后落 canceled 终态。
		_, _ = adapter.Cancel(ctx, job)
		if _, err := w.store.MarkCanceled(ctx, job.ID, "requested"); err == nil {
			w.broadcastJob(ctx, job.ID)
		}
		return
	}

	res, err := adapter.Poll(ctx, job, req)
	if err != nil {
		log.Printf("[poll] 任务 %s 轮询失败: %v", job.ID, err)
		// 连续失败交给超时机制（此处简单累加进度上限即可）
		return
	}
	switch res.Status {
	case adapters.UpSucceeded:
		w.finish(ctx, job, models.StatusSucceeded, res)
	case adapters.UpFailed:
		w.finish(ctx, job, models.StatusFailed, res)
	case adapters.UpBlocked:
		w.finish(ctx, job, models.StatusBlocked, res)
	default:
		if res.Progress > job.Progress {
			w.applyProgress(ctx, job.ID, res.Progress)
			w.broadcastJob(ctx, job.ID)
		}
	}
}

func (w *Worker) finish(ctx context.Context, job *models.Job, status string, res *adapters.Result) {
	resultURL, thumb := "", res.ThumbURL
	if len(res.ResultURLs) > 0 {
		resultURL = res.ResultURLs[0]
	}
	changed, err := w.store.FinishJob(ctx, job.ID, status, resultURL, thumb, res.ErrorMsg,
		res.ResultURLs, res.Cost, 100)
	if err != nil {
		log.Printf("[finish] 写入终态失败 %s: %v", job.ID, err)
		return
	}
	if !changed {
		// 已有终态（例如用户先取消），不覆盖，只记日志。
		log.Printf("[finish] 任务 %s 已是终态，丢弃晚到结果 status=%s", job.ID, status)
		return
	}
	if status == models.StatusSucceeded {
		for _, u := range res.ResultURLs {
			if _, err := w.store.CreateAsset(ctx, job.ProjectID, job.ID, job.TaskType, "output", u, thumb); err != nil {
				log.Printf("[finish] 写入资产失败: %v", err)
			}
		}
		if job.ProjectID != "" {
			if assets, err := w.store.ListAssets(ctx, job.ProjectID, "output", 1); err == nil && len(assets) > 0 {
				w.hub.Broadcast("asset.created", assets[0], job.ProjectID)
			}
		}
	} else {
		// 失败 / 审核拦截：把预扣的积分退还给用户
		if refunded, balance, err := w.store.RefundJobPoints(ctx, job.ID, "生成失败，积分已退还"); err != nil {
			log.Printf("[finish] 退还积分失败 %s: %v", job.ID, err)
		} else if refunded {
			w.hub.Broadcast("points.updated", map[string]any{"balance": balance, "reason": "refund"}, job.ProjectID)
		}
	}
	w.broadcastJob(ctx, job.ID)
}

func (w *Worker) fail(ctx context.Context, jobID, msg string) {
	_, _ = w.store.FinishJob(ctx, jobID, models.StatusFailed, "", "", msg, nil, 0, 0)
	if refunded, balance, err := w.store.RefundJobPoints(ctx, jobID, "生成失败，积分已退还"); err == nil && refunded {
		job, _ := w.store.GetJob(ctx, jobID)
		pid := ""
		if job != nil {
			pid = job.ProjectID
		}
		w.hub.Broadcast("points.updated", map[string]any{"balance": balance, "reason": "refund"}, pid)
	}
	w.broadcastJob(ctx, jobID)
}

func (w *Worker) applyProgress(ctx context.Context, jobID string, p int) {
	if p <= 0 {
		return
	}
	_ = w.store.SetProgress(ctx, jobID, p)
}

func (w *Worker) broadcastJob(ctx context.Context, jobID string) {
	job, err := w.store.GetJob(ctx, jobID)
	if err != nil {
		return
	}
	w.hub.Broadcast("job.updated", job, job.ProjectID)
}

var _ = fmt.Sprintf
