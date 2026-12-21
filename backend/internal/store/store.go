package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"aistudio/backend/internal/models"

	"github.com/google/uuid"
)

type Store struct {
	DB *sql.DB
}

func New(db *sql.DB) *Store { return &Store{DB: db} }

var ErrNotFound = errors.New("not found")

const jobCols = `j.id, COALESCE(j.project_id,''), COALESCE(j.parent_job_id,''), j.model_id,
	COALESCE(m.display_name,''), j.provider, j.task_type, COALESCE(j.provider_request_id,''),
	j.status, j.prompt, COALESCE(j.negative_prompt,''), COALESCE(j.params_json,'{}'),
	COALESCE(j.ref_images_json,'[]'), COALESCE(j.result_url,''), COALESCE(j.result_urls_json,'[]'),
	COALESCE(j.thumb_url,''), COALESCE(j.error_msg,''), j.progress, j.cost_actual,
	j.created_at, j.started_at, j.finished_at`

func scanJob(sc interface {
	Scan(dest ...any) error
}) (*models.Job, error) {
	j := &models.Job{}
	var refsJSON, resultsJSON, paramsJSON string
	var started, finished sql.NullTime
	err := sc.Scan(&j.ID, &j.ProjectID, &j.ParentJobID, &j.ModelID, &j.ModelName, &j.Provider,
		&j.TaskType, &j.ProviderRequestID, &j.Status, &j.Prompt, &j.NegativePrompt, &paramsJSON,
		&refsJSON, &j.ResultURL, &resultsJSON, &j.ThumbURL, &j.ErrorMsg, &j.Progress, &j.CostActual,
		&j.CreatedAt, &started, &finished)
	if err != nil {
		return nil, err
	}
	j.ParamsJSON = paramsJSON
	_ = json.Unmarshal([]byte(refsJSON), &j.RefImages)
	_ = json.Unmarshal([]byte(resultsJSON), &j.ResultURLs)
	if j.RefImages == nil {
		j.RefImages = []string{}
	}
	if j.ResultURLs == nil {
		j.ResultURLs = []string{}
	}
	if started.Valid {
		t := started.Time
		j.StartedAt = &t
	}
	if finished.Valid {
		t := finished.Time
		j.FinishedAt = &t
	}
	return j, nil
}

// ---------- Models ----------

func (s *Store) ListModels(ctx context.Context, taskType string, onlyEnabled bool) ([]models.Model, error) {
	q := `SELECT id, provider, upstream_model, task_type, display_name, description,
		capabilities_json, cost_per_unit, currency, enabled, sort_order FROM ai_models WHERE 1=1`
	var args []any
	if taskType != "" {
		q += " AND task_type = ?"
		args = append(args, taskType)
	}
	if onlyEnabled {
		q += " AND enabled = 1"
	}
	q += " ORDER BY sort_order ASC, id ASC"
	rows, err := s.DB.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Model{}
	for rows.Next() {
		var m models.Model
		var caps []byte
		if err := rows.Scan(&m.ID, &m.Provider, &m.UpstreamModel, &m.TaskType, &m.DisplayName,
			&m.Description, &caps, &m.CostPerUnit, &m.Currency, &m.Enabled, &m.SortOrder); err != nil {
			return nil, err
		}
		m.CapabilitiesJSON = string(caps)
		out = append(out, m)
	}
	return out, rows.Err()
}

func (s *Store) GetModel(ctx context.Context, id string) (*models.Model, error) {
	row := s.DB.QueryRowContext(ctx, `SELECT id, provider, upstream_model, task_type, display_name,
		description, capabilities_json, cost_per_unit, currency, enabled, sort_order
		FROM ai_models WHERE id = ?`, id)
	var m models.Model
	var caps []byte
	if err := row.Scan(&m.ID, &m.Provider, &m.UpstreamModel, &m.TaskType, &m.DisplayName, &m.Description,
		&caps, &m.CostPerUnit, &m.Currency, &m.Enabled, &m.SortOrder); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	m.CapabilitiesJSON = string(caps)
	return &m, nil
}

func (s *Store) UpsertModel(ctx context.Context, m models.Model) error {
	_, err := s.DB.ExecContext(ctx, `INSERT INTO ai_models
		(id, provider, upstream_model, task_type, display_name, description, capabilities_json,
		 cost_per_unit, currency, enabled, sort_order)
		VALUES (?,?,?,?,?,?,?,?,?,?,?)
		ON DUPLICATE KEY UPDATE provider=VALUES(provider), upstream_model=VALUES(upstream_model),
		 task_type=VALUES(task_type), display_name=VALUES(display_name), description=VALUES(description),
		 capabilities_json=VALUES(capabilities_json), cost_per_unit=VALUES(cost_per_unit),
		 currency=VALUES(currency), enabled=VALUES(enabled), sort_order=VALUES(sort_order)`,
		m.ID, m.Provider, m.UpstreamModel, m.TaskType, m.DisplayName, m.Description,
		m.CapabilitiesJSON, m.CostPerUnit, m.Currency, m.Enabled, m.SortOrder)
	return err
}

// UpdateModel 后台修改模型可运营字段（名称 / 描述 / 单价 / 启用 / 排序），不动 capabilities。
func (s *Store) UpdateModel(ctx context.Context, m models.Model) error {
	res, err := s.DB.ExecContext(ctx, `UPDATE ai_models SET display_name = ?, description = ?,
		cost_per_unit = ?, enabled = ?, sort_order = ? WHERE id = ?`,
		m.DisplayName, m.Description, m.CostPerUnit, m.Enabled, m.SortOrder, m.ID)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		var exists int
		if err := s.DB.QueryRowContext(ctx, `SELECT COUNT(1) FROM ai_models WHERE id = ?`, m.ID).Scan(&exists); err != nil {
			return err
		}
		if exists == 0 {
			return ErrNotFound
		}
	}
	return nil
}

// ---------- Projects ----------

func (s *Store) ListProjects(ctx context.Context, userID string) ([]models.Project, error) {
	rows, err := s.DB.QueryContext(ctx, `SELECT id, user_id, title, COALESCE(agent_state_json,'{}'),
		created_at, updated_at FROM ai_projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Project{}
	for rows.Next() {
		var p models.Project
		if err := rows.Scan(&p.ID, &p.UserID, &p.Title, &p.AgentStateJSON, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *Store) CreateProject(ctx context.Context, userID, title string) (*models.Project, error) {
	p := &models.Project{ID: uuid.NewString(), UserID: userID, Title: title, AgentStateJSON: "{}", CreatedAt: time.Now()}
	_, err := s.DB.ExecContext(ctx, `INSERT INTO ai_projects (id, user_id, title, agent_state_json) VALUES (?,?,?,?)`,
		p.ID, p.UserID, p.Title, p.AgentStateJSON)
	if err != nil {
		return nil, err
	}
	return s.GetProject(ctx, p.ID)
}

func (s *Store) GetProject(ctx context.Context, id string) (*models.Project, error) {
	row := s.DB.QueryRowContext(ctx, `SELECT id, user_id, title, COALESCE(agent_state_json,'{}'), created_at, updated_at
		FROM ai_projects WHERE id = ?`, id)
	var p models.Project
	if err := row.Scan(&p.ID, &p.UserID, &p.Title, &p.AgentStateJSON, &p.CreatedAt, &p.UpdatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return &p, nil
}

func (s *Store) UpdateProject(ctx context.Context, id string, title *string, agentState *string) error {
	if title != nil {
		if _, err := s.DB.ExecContext(ctx, `UPDATE ai_projects SET title = ? WHERE id = ?`, *title, id); err != nil {
			return err
		}
	}
	if agentState != nil {
		if _, err := s.DB.ExecContext(ctx, `UPDATE ai_projects SET agent_state_json = ? WHERE id = ?`, *agentState, id); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) DeleteProject(ctx context.Context, id string) error {
	_, err := s.DB.ExecContext(ctx, `DELETE FROM ai_projects WHERE id = ?`, id)
	return err
}

// ---------- Jobs ----------

type NewJob struct {
	ProjectID      string
	ParentJobID    string
	ModelID        string
	Provider       string
	TaskType       string
	Prompt         string
	NegativePrompt string
	ParamsJSON     string
	RefImages      []string
}

func (s *Store) CreateJob(ctx context.Context, in NewJob) (*models.Job, error) {
	refs, _ := json.Marshal(in.RefImages)
	job := &models.Job{
		ID:        uuid.NewString(),
		ProjectID: in.ProjectID,
		ModelID:   in.ModelID,
		Provider:  in.Provider,
		TaskType:  in.TaskType,
		Status:    models.StatusQueued,
		Prompt:    in.Prompt,
		RefImages: in.RefImages,
		ResultURLs: []string{},
		CreatedAt: time.Now(),
	}
	_, err := s.DB.ExecContext(ctx, `INSERT INTO ai_jobs
		(id, project_id, parent_job_id, model_id, provider, task_type, status, prompt, negative_prompt, params_json, ref_images_json)
		VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
		job.ID, nullIfEmpty(in.ProjectID), nullIfEmpty(in.ParentJobID), in.ModelID, in.Provider, in.TaskType,
		models.StatusQueued, in.Prompt, in.NegativePrompt, in.ParamsJSON, string(refs))
	if err != nil {
		return nil, err
	}
	return s.GetJob(ctx, job.ID)
}

func (s *Store) GetJob(ctx context.Context, id string) (*models.Job, error) {
	row := s.DB.QueryRowContext(ctx, `SELECT `+jobCols+` FROM ai_jobs j
		LEFT JOIN ai_models m ON m.id = j.model_id WHERE j.id = ?`, id)
	j, err := scanJob(row)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	return j, nil
}

func (s *Store) ListJobs(ctx context.Context, projectID, status, taskType string, limit, offset int) ([]models.Job, error) {
	q := `SELECT ` + jobCols + ` FROM ai_jobs j LEFT JOIN ai_models m ON m.id = j.model_id WHERE 1=1`
	var args []any
	if projectID != "" {
		q += " AND j.project_id = ?"
		args = append(args, projectID)
	}
	if status != "" {
		q += " AND j.status = ?"
		args = append(args, status)
	}
	if taskType != "" {
		q += " AND j.task_type = ?"
		args = append(args, taskType)
	}
	q += " ORDER BY j.created_at DESC LIMIT ? OFFSET ?"
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	args = append(args, limit, offset)
	rows, err := s.DB.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Job{}
	for rows.Next() {
		j, err := scanJob(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *j)
	}
	return out, rows.Err()
}

// MarkRunning 仅允许 queued -> running。
func (s *Store) MarkRunning(ctx context.Context, id string) (bool, error) {
	res, err := s.DB.ExecContext(ctx, `UPDATE ai_jobs SET status='running', started_at=NOW(), progress=3
		WHERE id=? AND status='queued'`, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}

func (s *Store) SetProviderRequestID(ctx context.Context, id, upstreamID string) error {
	_, err := s.DB.ExecContext(ctx, `UPDATE ai_jobs SET provider_request_id=? WHERE id=?`, upstreamID, id)
	return err
}

func (s *Store) SetProgress(ctx context.Context, id string, progress int) error {
	_, err := s.DB.ExecContext(ctx, `UPDATE ai_jobs SET progress=? WHERE id=? AND status='running'`, progress, id)
	return err
}

// FinishJob 写入终态：只有非终态才能被覆盖，防止晚到回调把 canceled 覆盖成 succeeded。
func (s *Store) FinishJob(ctx context.Context, id, status, resultURL, thumbURL, errMsg string, results []string, cost float64, progress int) (bool, error) {
	if !models.IsTerminal(status) {
		return false, errors.New("FinishJob 只接受终态")
	}
	resultsJSON, _ := json.Marshal(results)
	res, err := s.DB.ExecContext(ctx, `UPDATE ai_jobs SET status=?, result_url=?, result_urls_json=?,
		thumb_url=?, error_msg=?, cost_actual=?, progress=?, finished_at=NOW()
		WHERE id=? AND status IN ('queued','running','canceling')`,
		status, nullIfEmpty(resultURL), string(resultsJSON), nullIfEmpty(thumbURL),
		nullIfEmpty(errMsg), cost, progress, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}

type CancelResult struct {
	OK      bool   `json:"ok"`
	Status  string `json:"status"`
	Message string `json:"message"`
}

// RequestCancel 幂等：已终态直接返回当前状态。
func (s *Store) RequestCancel(ctx context.Context, id string) (string, bool) {
	var status string
	if err := s.DB.QueryRowContext(ctx, `SELECT status FROM ai_jobs WHERE id=?`, id).Scan(&status); err != nil {
		return "", false
	}
	if models.IsTerminal(status) {
		return status, false
	}
	if _, err := s.DB.ExecContext(ctx, `UPDATE ai_jobs SET status='canceling', cancel_requested_at=NOW()
		WHERE id=? AND status IN ('queued','running')`, id); err != nil {
		return status, false
	}
	_ = s.DB.QueryRowContext(ctx, `SELECT status FROM ai_jobs WHERE id=?`, id).Scan(&status)
	return status, true
}

func (s *Store) MarkCanceled(ctx context.Context, id, upstreamStatus string) (bool, error) {
	res, err := s.DB.ExecContext(ctx, `UPDATE ai_jobs SET status='canceled', upstream_cancel_status=?,
		finished_at=NOW(), progress=0 WHERE id=? AND status IN ('queued','running','canceling')`,
		upstreamStatus, id)
	if err != nil {
		return false, err
	}
	n, _ := res.RowsAffected()
	return n == 1, nil
}

// ListPollableJobs 供轮询兜底：正在运行且已有上游任务号的任务。
func (s *Store) ListPollableJobs(ctx context.Context, limit int) ([]models.Job, error) {
	rows, err := s.DB.QueryContext(ctx, `SELECT `+jobCols+` FROM ai_jobs j
		LEFT JOIN ai_models m ON m.id = j.model_id
		WHERE j.status IN ('running','canceling') AND j.provider_request_id <> ''
		ORDER BY j.created_at ASC LIMIT ?`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Job{}
	for rows.Next() {
		j, err := scanJob(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, *j)
	}
	return out, rows.Err()
}

// ---------- Assets ----------

func (s *Store) CreateAsset(ctx context.Context, projectID, jobID, assetType, tag, url, thumb string) (*models.Asset, error) {
	a := &models.Asset{
		ID: uuid.NewString(), ProjectID: projectID, JobID: jobID, AssetType: assetType,
		Tag: tag, URL: url, ThumbURL: thumb, CreatedAt: time.Now(),
	}
	_, err := s.DB.ExecContext(ctx, `INSERT INTO ai_assets (id, project_id, job_id, asset_type, tag, url, thumb_url)
		VALUES (?,?,?,?,?,?,?)`,
		a.ID, nullIfEmpty(projectID), nullIfEmpty(jobID), assetType, tag, url, nullIfEmpty(thumb))
	if err != nil {
		return nil, err
	}
	return a, nil
}

func (s *Store) ListAssets(ctx context.Context, projectID, tag string, limit int) ([]models.Asset, error) {
	q := `SELECT id, COALESCE(project_id,''), COALESCE(job_id,''), asset_type, tag, url, COALESCE(thumb_url,''), created_at
		FROM ai_assets WHERE 1=1`
	var args []any
	if projectID != "" {
		q += " AND project_id = ?"
		args = append(args, projectID)
	}
	if tag != "" {
		q += " AND tag = ?"
		args = append(args, tag)
	}
	q += " ORDER BY created_at DESC LIMIT ?"
	if limit <= 0 {
		limit = 100
	}
	args = append(args, limit)
	rows, err := s.DB.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Asset{}
	for rows.Next() {
		var a models.Asset
		if err := rows.Scan(&a.ID, &a.ProjectID, &a.JobID, &a.AssetType, &a.Tag, &a.URL, &a.ThumbURL, &a.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

func (s *Store) DeleteAsset(ctx context.Context, id string) error {
	_, err := s.DB.ExecContext(ctx, `DELETE FROM ai_assets WHERE id = ?`, id)
	return err
}

func nullIfEmpty(s string) any {
	if strings.TrimSpace(s) == "" {
		return nil
	}
	return s
}
