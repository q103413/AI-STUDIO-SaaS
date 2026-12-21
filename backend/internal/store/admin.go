package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"aistudio/backend/internal/models"
)

// ---------- 后台：用户管理 ----------

const adminUserSelect = `SELECT u.id, u.username, COALESCE(u.email,''), u.nickname, u.role, u.points,
	u.status, u.created_at, u.last_login_at,
	(SELECT COUNT(1) FROM ai_projects p WHERE p.user_id = u.id) AS project_count,
	(SELECT COUNT(1) FROM ai_jobs j JOIN ai_projects p2 ON p2.id = j.project_id WHERE p2.user_id = u.id) AS job_count,
	COALESCE((SELECT SUM(-l.delta) FROM ai_point_logs l WHERE l.user_id = u.id AND l.kind = 'consume'), 0) AS spent,
	COALESCE((SELECT SUM(l.delta) FROM ai_point_logs l WHERE l.user_id = u.id AND l.kind = 'recharge'), 0) AS recharged
	FROM ai_users u`

func scanAdminUserRow(sc interface{ Scan(dest ...any) error }) (*models.AdminUserRow, error) {
	r := &models.AdminUserRow{}
	var last sql.NullTime
	if err := sc.Scan(&r.ID, &r.Username, &r.Email, &r.Nickname, &r.Role, &r.Points, &r.Status,
		&r.CreatedAt, &last, &r.ProjectCount, &r.JobCount, &r.SpentPoints, &r.RechargedPoints); err != nil {
		return nil, err
	}
	if last.Valid {
		t := last.Time
		r.LastLoginAt = &t
	}
	return r, nil
}

// ListUsers 后台用户列表：q 模糊匹配用户名 / 昵称 / 邮箱，status/role 可空。
func (s *Store) ListUsers(ctx context.Context, q, status, role string, limit, offset int) ([]models.AdminUserRow, int64, error) {
	where := []string{"1=1"}
	args := []any{}
	if q = strings.TrimSpace(q); q != "" {
		where = append(where, "(u.username LIKE ? OR u.nickname LIKE ? OR COALESCE(u.email,'') LIKE ?)")
		like := "%" + q + "%"
		args = append(args, like, like, like)
	}
	if status != "" {
		where = append(where, "u.status = ?")
		args = append(args, status)
	}
	if role != "" {
		where = append(where, "u.role = ?")
		args = append(args, role)
	}
	cond := strings.Join(where, " AND ")

	var total int64
	if err := s.DB.QueryRowContext(ctx, `SELECT COUNT(1) FROM ai_users u WHERE `+cond, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	rows, err := s.DB.QueryContext(ctx, adminUserSelect+` WHERE `+cond+` ORDER BY u.created_at DESC, u.id ASC LIMIT ? OFFSET ?`,
		append(args, limit, offset)...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []models.AdminUserRow{}
	for rows.Next() {
		r, err := scanAdminUserRow(rows)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, *r)
	}
	return out, total, rows.Err()
}

// GetAdminUser 单用户（带聚合）。
func (s *Store) GetAdminUser(ctx context.Context, id string) (*models.AdminUserRow, error) {
	row := s.DB.QueryRowContext(ctx, adminUserSelect+` WHERE u.id = ?`, id)
	r, err := scanAdminUserRow(row)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	return r, err
}

// UpdateUserProfile 局部更新昵称 / 邮箱 / 角色 / 状态，nil 表示不改。
func (s *Store) UpdateUserProfile(ctx context.Context, id string, nickname, email, role *string, status *int) error {
	sets := []string{}
	args := []any{}
	if nickname != nil {
		sets = append(sets, "nickname = ?")
		args = append(args, strings.TrimSpace(*nickname))
	}
	if email != nil {
		sets = append(sets, "email = ?")
		args = append(args, nullIfEmpty(strings.TrimSpace(*email)))
	}
	if role != nil {
		sets = append(sets, "role = ?")
		args = append(args, *role)
	}
	if status != nil {
		sets = append(sets, "status = ?")
		args = append(args, *status)
	}
	if len(sets) == 0 {
		return nil
	}
	args = append(args, id)
	res, err := s.DB.ExecContext(ctx, `UPDATE ai_users SET `+strings.Join(sets, ", ")+` WHERE id = ?`, args...)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		// 值没变时 RowsAffected 也是 0，这里再用存在性区分
		var exists int
		if err := s.DB.QueryRowContext(ctx, `SELECT COUNT(1) FROM ai_users WHERE id = ?`, id).Scan(&exists); err != nil {
			return err
		}
		if exists == 0 {
			return ErrNotFound
		}
	}
	return nil
}

func (s *Store) SetPassword(ctx context.Context, id, hash string) error {
	res, err := s.DB.ExecContext(ctx, `UPDATE ai_users SET password_hash = ? WHERE id = ?`, hash, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}

// CountAdmins 统计管理员数量，用于避免把最后一个管理员降级 / 删除。
func (s *Store) CountAdmins(ctx context.Context) (int64, error) {
	var n int64
	err := s.DB.QueryRowContext(ctx, `SELECT COUNT(1) FROM ai_users WHERE role = 'admin' AND status = 1`).Scan(&n)
	return n, err
}

// DeleteUserCascade 删除用户及其项目 / 任务 / 资产 / 积分流水。
func (s *Store) DeleteUserCascade(ctx context.Context, id string) error {
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	steps := []string{
		`DELETE a FROM ai_assets a JOIN ai_projects p ON p.id = a.project_id WHERE p.user_id = ?`,
		`DELETE j FROM ai_jobs j JOIN ai_projects p ON p.id = j.project_id WHERE p.user_id = ?`,
		`DELETE FROM ai_projects WHERE user_id = ?`,
		`DELETE FROM ai_point_logs WHERE user_id = ?`,
		`DELETE FROM ai_users WHERE id = ?`,
	}
	for _, q := range steps {
		if _, err := tx.ExecContext(ctx, q, id); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// ---------- 后台：积分流水 ----------

// ListAllPointLogs 全局流水，kind / q（用户名昵称）可空。
func (s *Store) ListAllPointLogs(ctx context.Context, kind, q string, limit, offset int) ([]models.AdminPointLog, int64, error) {
	where := []string{"1=1"}
	args := []any{}
	if kind != "" {
		where = append(where, "l.kind = ?")
		args = append(args, kind)
	}
	if q = strings.TrimSpace(q); q != "" {
		where = append(where, "(u.username LIKE ? OR u.nickname LIKE ? OR l.reason LIKE ?)")
		like := "%" + q + "%"
		args = append(args, like, like, like)
	}
	cond := strings.Join(where, " AND ")

	var total int64
	if err := s.DB.QueryRowContext(ctx, `SELECT COUNT(1) FROM ai_point_logs l
		LEFT JOIN ai_users u ON u.id = l.user_id WHERE `+cond, args...).Scan(&total); err != nil {
		return nil, 0, err
	}
	if limit <= 0 || limit > 200 {
		limit = 30
	}
	rows, err := s.DB.QueryContext(ctx, `SELECT l.id, l.user_id, l.delta, l.balance_after, l.kind, l.reason,
		COALESCE(l.job_id,''), l.created_at, COALESCE(u.username,''), COALESCE(u.nickname,'')
		FROM ai_point_logs l LEFT JOIN ai_users u ON u.id = l.user_id
		WHERE `+cond+` ORDER BY l.created_at DESC, l.id DESC LIMIT ? OFFSET ?`, append(args, limit, offset)...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []models.AdminPointLog{}
	for rows.Next() {
		var p models.AdminPointLog
		if err := rows.Scan(&p.ID, &p.UserID, &p.Delta, &p.Balance, &p.Kind, &p.Reason, &p.JobID,
			&p.CreatedAt, &p.Username, &p.Nickname); err != nil {
			return nil, 0, err
		}
		out = append(out, p)
	}
	return out, total, rows.Err()
}

// ---------- 后台：统计 ----------

func (s *Store) AdminOverview(ctx context.Context) (*models.AdminOverview, error) {
	o := &models.AdminOverview{}
	db := s.DB

	scalars := []struct {
		dest *int64
		q    string
	}{
		{&o.UsersTotal, `SELECT COUNT(1) FROM ai_users`},
		{&o.UsersActive, `SELECT COUNT(1) FROM ai_users WHERE status = 1`},
		{&o.UsersDisabled, `SELECT COUNT(1) FROM ai_users WHERE status = 0`},
		{&o.UsersNewToday, `SELECT COUNT(1) FROM ai_users WHERE created_at >= CURDATE()`},
		{&o.Admins, `SELECT COUNT(1) FROM ai_users WHERE role = 'admin'`},
		{&o.ProjectsTotal, `SELECT COUNT(1) FROM ai_projects`},
		{&o.JobsTotal, `SELECT COUNT(1) FROM ai_jobs`},
		{&o.JobsToday, `SELECT COUNT(1) FROM ai_jobs WHERE created_at >= CURDATE()`},
		{&o.JobsRunning, `SELECT COUNT(1) FROM ai_jobs WHERE status IN ('queued','running','canceling')`},
		{&o.JobsSucceeded, `SELECT COUNT(1) FROM ai_jobs WHERE status = 'succeeded'`},
		{&o.JobsFailed, `SELECT COUNT(1) FROM ai_jobs WHERE status IN ('failed','blocked')`},
		{&o.PointsBalance, `SELECT COALESCE(SUM(points),0) FROM ai_users`},
		{&o.PointsConsumed, `SELECT COALESCE(SUM(-delta),0) FROM ai_point_logs WHERE kind = 'consume'`},
		{&o.PointsRefunded, `SELECT COALESCE(SUM(delta),0) FROM ai_point_logs WHERE kind = 'refund'`},
		{&o.PointsRecharged, `SELECT COALESCE(SUM(delta),0) FROM ai_point_logs WHERE kind = 'recharge'`},
		{&o.PointsConsumed24h, `SELECT COALESCE(SUM(-delta),0) FROM ai_point_logs WHERE kind = 'consume' AND created_at >= CURDATE()`},
	}
	for _, s2 := range scalars {
		if err := db.QueryRowContext(ctx, s2.q).Scan(s2.dest); err != nil {
			return nil, fmt.Errorf("stat: %w", err)
		}
	}

	// 模型用量 Top 5
	rows, err := db.QueryContext(ctx, `SELECT j.model_id, COALESCE(m.display_name, j.model_id), COUNT(1) c
		FROM ai_jobs j LEFT JOIN ai_models m ON m.id = j.model_id
		GROUP BY j.model_id ORDER BY c DESC LIMIT 5`)
	if err != nil {
		return nil, err
	}
	o.TopModels = []models.ModelUsage{}
	for rows.Next() {
		var u models.ModelUsage
		if err := rows.Scan(&u.ModelID, &u.ModelName, &u.Count); err != nil {
			rows.Close()
			return nil, err
		}
		o.TopModels = append(o.TopModels, u)
	}
	rows.Close()

	// 近 7 天（含今天）按天统计
	byDate := map[string]*models.DailyCount{}
	for i := 6; i >= 0; i-- {
		d := time.Now().AddDate(0, 0, -i).Format("2006-01-02")
		byDate[d] = &models.DailyCount{Date: d}
	}
	jr, err := db.QueryContext(ctx, `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') d, COUNT(1) FROM ai_jobs
		WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY d`)
	if err != nil {
		return nil, err
	}
	for jr.Next() {
		var d string
		var c int64
		if err := jr.Scan(&d, &c); err != nil {
			jr.Close()
			return nil, err
		}
		if v, ok := byDate[d]; ok {
			v.Jobs = c
		}
	}
	jr.Close()
	lr, err := db.QueryContext(ctx, `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') d, COALESCE(SUM(-delta),0)
		FROM ai_point_logs WHERE kind = 'consume' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY d`)
	if err != nil {
		return nil, err
	}
	for lr.Next() {
		var d string
		var c int64
		if err := lr.Scan(&d, &c); err != nil {
			lr.Close()
			return nil, err
		}
		if v, ok := byDate[d]; ok {
			v.Consumed = c
		}
	}
	lr.Close()
	o.Daily = make([]models.DailyCount, 0, 7)
	for i := 6; i >= 0; i-- {
		d := time.Now().AddDate(0, 0, -i).Format("2006-01-02")
		o.Daily = append(o.Daily, *byDate[d])
	}

	// 最近注册用户
	users, _, err := s.ListUsers(ctx, "", "", "", 5, 0)
	if err != nil {
		return nil, err
	}
	o.RecentUsers = users
	return o, nil
}
