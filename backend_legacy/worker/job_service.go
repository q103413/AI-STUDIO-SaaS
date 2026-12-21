package worker

import (
	"context"
	"fmt"
	"time"

	"github.com/go-redis/redis/v8"

	"aistudio/backend/models"
	"aistudio/backend/pkg"
)

// JobService 任务状态流转服务，封装防竞态铁律
type JobService struct{}

func NewJobService() *JobService { return &JobService{} }

// LockJob 获取 Redis 分布式锁，防取消与回调并发写库
func (s *JobService) LockJob(ctx context.Context, jobID uint) (func(), error) {
	key := fmt.Sprintf("job:lock:%d", jobID)
	// 简单 SETNX 实现，锁 10 秒
	ok, err := pkg.RDB.SetNX(ctx, key, "1", 10*time.Second).Result()
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, fmt.Errorf("job %d 正被其他操作锁定", jobID)
	}
	unlock := func() {
		pkg.RDB.Del(context.Background(), key)
	}
	return unlock, nil
}

// Transition 带终态保护的状态流转（乐观锁 + 分布式锁）
// 若已是终态，禁止覆盖；晚到回调只记日志
func (s *JobService) Transition(ctx context.Context, jobID uint, next models.JobStatus, updater func(j *models.AIJob)) error {
	unlock, err := s.LockJob(ctx, jobID)
	if err != nil {
		return err
	}
	defer unlock()

	var job models.AIJob
	if err := pkg.DB.WithContext(ctx).First(&job, jobID).Error; err != nil {
		return err
	}

	// 终态保护：若当前已是终态，严禁覆盖
	if job.Status.IsTerminal() {
		return fmt.Errorf("job %d 已处于终态 %s，拒绝流转到 %s", jobID, job.Status, next)
	}

	// 校验状态流转合法性
	if !job.Status.CanTransitionTo(next) {
		return fmt.Errorf("非法状态流转: %s -> %s", job.Status, next)
	}

	oldVersion := job.Version
	job.Status = next
	job.Version = oldVersion + 1
	if next.IsTerminal() {
		job.FinishedAt = time.Now().Unix()
	}
	if updater != nil {
		updater(&job)
	}

	// 乐观锁更新：仅当 version 未变时生效
	res := pkg.DB.WithContext(ctx).Model(&models.AIJob{}).
		Where("id = ? AND version = ?", job.ID, oldVersion).
		Updates(map[string]interface{}{
			"status":       job.Status,
			"version":      job.Version,
			"finished_at":  job.FinishedAt,
			"result_url":   job.ResultURL,
			"thumb_url":    job.ThumbURL,
			"error_msg":    job.ErrorMsg,
			"cost_actual":  job.CostActual,
		})
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return fmt.Errorf("job %d 并发更新冲突，状态未变更", jobID)
	}
	return nil
}
