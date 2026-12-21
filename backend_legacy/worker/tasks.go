package worker

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/hibiken/asynq"

	"aistudio/backend/adapters"
	"aistudio/backend/models"
	"aistudio/backend/pkg"
)

// 队列任务类型
const (
	TypeGenImage = "gen:image"
	TypeGenVideo = "gen:video"
	TypePoll     = "gen:poll"
)

// GenPayload 生成任务载荷
type GenPayload struct {
	JobID     uint   `json:"job_id"`
	ModelID   uint   `json:"model_id"`
	Provider  string `json:"provider"`
}

// RegisterTasks 注册所有队列任务处理器
func RegisterTasks(mux *asynq.ServeMux, registry *adapters.Registry, svc *JobService, hub *pkg.Hub) {
	mux.HandleFunc(TypeGenImage, func(ctx context.Context, t *asynq.Task) error {
		return handleGen(ctx, t, registry, svc, hub)
	})
	mux.HandleFunc(TypeGenVideo, func(ctx context.Context, t *asynq.Task) error {
		return handleGen(ctx, t, registry, svc, hub)
	})
	mux.HandleFunc(TypePoll, func(ctx context.Context, t *asynq.Task) error {
		return handlePoll(ctx, t, registry, svc, hub)
	})
}

// handleGen 执行生成任务（同步模型也在此异步执行）
func handleGen(ctx context.Context, t *asynq.Task, registry *adapters.Registry, svc *JobService, hub *pkg.Hub) error {
	var p GenPayload
	if err := json.Unmarshal(t.Payload(), &p); err != nil {
		return err
	}

	// 更新为 running
	if err := svc.Transition(ctx, p.JobID, models.StatusRunning, nil); err != nil {
		return err
	}
	notify(hub, p.JobID, models.StatusRunning, "")

	adapter, ok := registry.Get(p.Provider)
	if !ok {
		svc.Transition(ctx, p.JobID, models.StatusFailed, func(j *models.AIJob) {
			j.ErrorMsg = "未找到适配器: " + p.Provider
		})
		return fmt.Errorf("unknown provider %s", p.Provider)
	}

	// 从 DB 读取任务详情，构造 SubmitRequest
	var job models.AIJob
	pkg.DB.WithContext(ctx).First(&job, p.JobID)
	var params map[string]any
	json.Unmarshal([]byte(job.ParamsJSON), &params)

	resp, err := adapter.Submit(ctx, &adapters.SubmitRequest{
		Prompt: job.Prompt,
		Params: params,
	})
	if err != nil {
		svc.Transition(ctx, p.JobID, models.StatusFailed, func(j *models.AIJob) {
			j.ErrorMsg = err.Error()
		})
		notify(hub, p.JobID, models.StatusFailed, err.Error())
		return err
	}

	// 同步结果直接完成
	if !resp.Async && resp.ResultURL != "" {
		svc.Transition(ctx, p.JobID, models.StatusSucceeded, func(j *models.AIJob) {
			j.ResultURL = resp.ResultURL
		})
		notify(hub, p.JobID, models.StatusSucceeded, resp.ResultURL)
		return nil
	}

	// 异步：记录 provider_request_id 并排队轮询
	pkg.DB.WithContext(ctx).Model(&models.AIJob{}).Where("id = ?", p.JobID).
		Update("provider_request_id", resp.ProviderRequestID)

	return nil
}

// handlePoll 轮询异步任务状态
func handlePoll(ctx context.Context, t *asynq.Task, registry *adapters.Registry, svc *JobService, hub *pkg.Hub) error {
	var p GenPayload
	if err := json.Unmarshal(t.Payload(), &p); err != nil {
		return err
	}

	adapter, ok := registry.Get(p.Provider)
	if !ok {
		return fmt.Errorf("unknown provider %s", p.Provider)
	}

	var job models.AIJob
	if err := pkg.DB.WithContext(ctx).First(&job, p.JobID).Error; err != nil {
		return err
	}

	result, err := adapter.Poll(ctx, job.ProviderRequestID)
	if err != nil {
		return err
	}

	switch {
	case result.Blocked:
		svc.Transition(ctx, p.JobID, models.StatusBlocked, func(j *models.AIJob) {
			j.ErrorMsg = "触发内容审核"
		})
		notify(hub, p.JobID, models.StatusBlocked, "触发审核")
	case result.Status == models.StatusSucceeded:
		svc.Transition(ctx, p.JobID, models.StatusSucceeded, func(j *models.AIJob) {
			j.ResultURL = result.ResultURL
			j.ThumbURL = result.ThumbURL
		})
		notify(hub, p.JobID, models.StatusSucceeded, result.ResultURL)
	case result.Status == models.StatusFailed:
		svc.Transition(ctx, p.JobID, models.StatusFailed, func(j *models.AIJob) {
			j.ErrorMsg = result.ErrorMsg
		})
		notify(hub, p.JobID, models.StatusFailed, result.ErrorMsg)
	}

	return nil
}

func notify(hub *pkg.Hub, jobID uint, status models.JobStatus, msg string) {
	hub.Broadcast(pkg.Event{
		Type: "job_update",
		Data: map[string]interface{}{
			"job_id":    jobID,
			"status":    status,
			"error_msg": msg,
		},
	})
}
