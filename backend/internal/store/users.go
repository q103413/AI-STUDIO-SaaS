package store

import (
	"context"
	"database/sql"
	"errors"
	"strings"
	"time"

	"aistudio/backend/internal/models"

	"github.com/go-sql-driver/mysql"
	"github.com/google/uuid"
)

var ErrUsernameTaken = errors.New("该用户名已被注册")
var ErrInsufficientPoints = errors.New("积分不足")

// ---------- 用户 ----------

const userCols = `id, username, COALESCE(email,''), nickname, role, points, status, created_at, last_login_at`

func scanUser(sc interface{ Scan(dest ...any) error }) (*models.User, error) {
	u := &models.User{}
	var last sql.NullTime
	if err := sc.Scan(&u.ID, &u.Username, &u.Email, &u.Nickname, &u.Role, &u.Points, &u.Status, &u.CreatedAt, &last); err != nil {
		return nil, err
	}
	if last.Valid {
		t := last.Time
		u.LastLoginAt = &t
	}
	return u, nil
}

// CreateUser 建号并写入初始积分（注册赠送），同一事务内记一条流水。
func (s *Store) CreateUser(ctx context.Context, username, email, nickname, passwordHash string, bonus int64) (*models.User, error) {
	return s.CreateUserWithID(ctx, uuid.NewString(), username, email, nickname, passwordHash, bonus)
}

// CreateUserWithID 允许指定用户 ID（演示账号需要固定 ID 承接历史数据）。
func (s *Store) CreateUserWithID(ctx context.Context, id, username, email, nickname, passwordHash string, bonus int64) (*models.User, error) {
	u := &models.User{
		ID:       id,
		Username: username,
		Email:    email,
		Nickname: nickname,
		Role:     "user",
		Points:   bonus,
	}
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback() }()

	_, err = tx.ExecContext(ctx, `INSERT INTO ai_users (id, username, email, password_hash, nickname, role, points)
		VALUES (?,?,?,?,?,?,?)`, u.ID, u.Username, nullIfEmpty(u.Email), passwordHash, u.Nickname, u.Role, u.Points)
	if err != nil {
		var me *mysql.MySQLError
		if errors.As(err, &me) && me.Number == 1062 {
			return nil, ErrUsernameTaken
		}
		return nil, err
	}
	if bonus > 0 {
		if _, err := tx.ExecContext(ctx, `INSERT INTO ai_point_logs (id, user_id, delta, balance_after, kind, reason)
			VALUES (?,?,?,?,?,?)`, uuid.NewString(), u.ID, bonus, bonus, models.PointsKindSignup, "注册赠送体验积分"); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	created, err := s.GetUserByID(ctx, u.ID)
	if err != nil {
		return nil, err
	}
	return created, nil
}

// GetUserByUsername 同时返回密码哈希，供登录校验。
func (s *Store) GetUserByUsername(ctx context.Context, username string) (*models.User, string, error) {
	row := s.DB.QueryRowContext(ctx, `SELECT `+userCols+`, password_hash FROM ai_users WHERE username = ?`, username)
	u := &models.User{}
	var last sql.NullTime
	var hash string
	if err := row.Scan(&u.ID, &u.Username, &u.Email, &u.Nickname, &u.Role, &u.Points, &u.Status, &u.CreatedAt, &last, &hash); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, "", ErrNotFound
		}
		return nil, "", err
	}
	if last.Valid {
		t := last.Time
		u.LastLoginAt = &t
	}
	return u, hash, nil
}

func (s *Store) GetUserByID(ctx context.Context, id string) (*models.User, error) {
	row := s.DB.QueryRowContext(ctx, `SELECT `+userCols+` FROM ai_users WHERE id = ?`, id)
	u, err := scanUser(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	return u, err
}

func (s *Store) TouchLogin(ctx context.Context, id string) {
	_, _ = s.DB.ExecContext(ctx, `UPDATE ai_users SET last_login_at = NOW() WHERE id = ?`, id)
}

// ---------- 积分 ----------

// AdjustPoints 原子加减积分并写流水，返回最新余额。delta 为负时余额不足返回 ErrInsufficientPoints。
func (s *Store) AdjustPoints(ctx context.Context, userID string, delta int64, kind, reason, jobID string) (int64, error) {
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer func() { _ = tx.Rollback() }()

	if delta < 0 {
		res, err := tx.ExecContext(ctx, `UPDATE ai_users SET points = points - ? WHERE id = ? AND points >= ?`,
			-delta, userID, -delta)
		if err != nil {
			return 0, err
		}
		if n, _ := res.RowsAffected(); n == 0 {
			return 0, ErrInsufficientPoints
		}
	} else {
		if _, err := tx.ExecContext(ctx, `UPDATE ai_users SET points = points + ? WHERE id = ?`, delta, userID); err != nil {
			return 0, err
		}
	}

	var balance int64
	if err := tx.QueryRowContext(ctx, `SELECT points FROM ai_users WHERE id = ?`, userID).Scan(&balance); err != nil {
		return 0, err
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO ai_point_logs (id, user_id, delta, balance_after, kind, reason, job_id)
		VALUES (?,?,?,?,?,?,?)`,
		uuid.NewString(), userID, delta, balance, kind, reason, nullIfEmpty(jobID)); err != nil {
		return 0, err
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return balance, nil
}

// RefundJobPoints 幂等退还某任务扣掉的积分：已有 refund 流水则直接跳过。
func (s *Store) RefundJobPoints(ctx context.Context, jobID, reason string) (bool, int64, error) {
	if strings.TrimSpace(jobID) == "" {
		return false, 0, nil
	}
	var userID string
	var spent int64
	err := s.DB.QueryRowContext(ctx, `SELECT user_id, -delta FROM ai_point_logs
		WHERE job_id = ? AND kind = ? ORDER BY created_at DESC LIMIT 1`,
		jobID, models.PointsKindConsume).Scan(&userID, &spent)
	if errors.Is(err, sql.ErrNoRows) {
		return false, 0, nil // 没有扣费记录（如历史任务），无需退
	}
	if err != nil {
		return false, 0, err
	}
	var exists int
	if err := s.DB.QueryRowContext(ctx, `SELECT COUNT(1) FROM ai_point_logs WHERE job_id = ? AND kind = ?`,
		jobID, models.PointsKindRefund).Scan(&exists); err != nil {
		return false, 0, err
	}
	if exists > 0 {
		return false, 0, nil
	}
	balance, err := s.AdjustPoints(ctx, userID, spent, models.PointsKindRefund, reason, jobID)
	if err != nil {
		return false, 0, err
	}
	return true, balance, nil
}

func (s *Store) ListPointLogs(ctx context.Context, userID string, limit int) ([]models.PointLog, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	rows, err := s.DB.QueryContext(ctx, `SELECT id, user_id, delta, balance_after, kind, reason,
		COALESCE(job_id,''), created_at FROM ai_point_logs WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?`,
		userID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.PointLog{}
	for rows.Next() {
		var p models.PointLog
		if err := rows.Scan(&p.ID, &p.UserID, &p.Delta, &p.Balance, &p.Kind, &p.Reason, &p.JobID, &p.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// ---------- 归属校验 ----------

// ProjectOwnerID 返回项目归属用户；项目不存在返回 ErrNotFound。
func (s *Store) ProjectOwnerID(ctx context.Context, projectID string) (string, error) {
	var uid string
	err := s.DB.QueryRowContext(ctx, `SELECT user_id FROM ai_projects WHERE id = ?`, projectID).Scan(&uid)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return uid, err
}

// JobOwnerID 通过任务所属项目反查归属用户（无项目的任务返回空串）。
func (s *Store) JobOwnerID(ctx context.Context, jobID string) (string, error) {
	var uid sql.NullString
	err := s.DB.QueryRowContext(ctx, `SELECT p.user_id FROM ai_jobs j
		LEFT JOIN ai_projects p ON p.id = j.project_id WHERE j.id = ?`, jobID).Scan(&uid)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return uid.String, err
}

// AssetOwnerID 通过资产所属项目反查归属用户。
func (s *Store) AssetOwnerID(ctx context.Context, assetID string) (string, error) {
	var uid sql.NullString
	err := s.DB.QueryRowContext(ctx, `SELECT p.user_id FROM ai_assets a
		LEFT JOIN ai_projects p ON p.id = a.project_id WHERE a.id = ?`, assetID).Scan(&uid)
	if errors.Is(err, sql.ErrNoRows) {
		return "", ErrNotFound
	}
	return uid.String, err
}

// ListJobsByUser 只返回该用户名下项目的任务。
func (s *Store) ListJobsByUser(ctx context.Context, userID, projectID, status, taskType string, limit, offset int) ([]models.Job, error) {
	q := `SELECT ` + jobCols + ` FROM ai_jobs j
		LEFT JOIN ai_models m ON m.id = j.model_id
		LEFT JOIN ai_projects p ON p.id = j.project_id
		WHERE p.user_id = ?`
	args := []any{userID}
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

// GetJobByUser 限定归属用户读取任务，跨用户返回 ErrNotFound。
func (s *Store) GetJobByUser(ctx context.Context, jobID, userID string) (*models.Job, error) {
	row := s.DB.QueryRowContext(ctx, `SELECT `+jobCols+` FROM ai_jobs j
		LEFT JOIN ai_models m ON m.id = j.model_id
		LEFT JOIN ai_projects p ON p.id = j.project_id
		WHERE j.id = ? AND p.user_id = ?`, jobID, userID)
	j, err := scanJob(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	return j, err
}

// ListAssetsByUser 只返回该用户名下项目的资产。
func (s *Store) ListAssetsByUser(ctx context.Context, userID, projectID, tag string, limit int) ([]models.Asset, error) {
	q := `SELECT a.id, COALESCE(a.project_id,''), COALESCE(a.job_id,''), a.asset_type, a.tag, a.url,
		COALESCE(a.thumb_url,''), a.created_at FROM ai_assets a
		LEFT JOIN ai_projects p ON p.id = a.project_id WHERE p.user_id = ?`
	args := []any{userID}
	if projectID != "" {
		q += " AND a.project_id = ?"
		args = append(args, projectID)
	}
	if tag != "" {
		q += " AND a.tag = ?"
		args = append(args, tag)
	}
	q += " ORDER BY a.created_at DESC LIMIT ?"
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

// EnsureDevUser 为历史数据（local-user）准备一个演示账号，密码由调用方决定。
func (s *Store) EnsureDevUser(ctx context.Context, username, nickname, passwordHash string, bonus int64) (*models.User, error) {
	u, _, err := s.GetUserByUsername(ctx, username)
	if err == nil {
		return u, nil
	}
	if !errors.Is(err, ErrNotFound) {
		return nil, err
	}
	return s.CreateUser(ctx, username, "", nickname, passwordHash, bonus)
}

var _ = time.Now
