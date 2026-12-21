package store

import (
	"context"
	"encoding/json"
	"strconv"
	"strings"

	"aistudio/backend/internal/models"
)

// 运行时配置存在 ai_settings(k,v)，未写入的键回落到传入的默认值（来自 .env / 代码默认）。
const (
	SettingSiteName        = "site_name"
	SettingAnnouncement    = "announcement"
	SettingSignupBonus     = "signup_bonus_points"
	SettingTokenTTL        = "token_ttl_hours"
	SettingRegisterEnabled = "register_enabled"
	SettingPackages        = "recharge_packages"
)

// GetSettings 读出全部键值（缺失键不会出现在结果里）。
func (s *Store) GetSettings(ctx context.Context) (map[string]string, error) {
	rows, err := s.DB.QueryContext(ctx, `SELECT k, v FROM ai_settings`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]string{}
	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err != nil {
			return nil, err
		}
		out[k] = v
	}
	return out, rows.Err()
}

// SaveSettings 逐键 upsert。
func (s *Store) SaveSettings(ctx context.Context, kv map[string]string) error {
	for k, v := range kv {
		if _, err := s.DB.ExecContext(ctx, `INSERT INTO ai_settings (k, v) VALUES (?,?)
			ON DUPLICATE KEY UPDATE v = VALUES(v), updated_at = CURRENT_TIMESTAMP`, k, v); err != nil {
			return err
		}
	}
	return nil
}

// LoadAppSettings 把 DB 覆盖合并到默认值上，解析失败时保留默认。
func (s *Store) LoadAppSettings(ctx context.Context, def models.Settings) (models.Settings, error) {
	kv, err := s.GetSettings(ctx)
	if err != nil {
		return def, err
	}
	out := def
	if v := strings.TrimSpace(kv[SettingSiteName]); v != "" {
		out.SiteName = v
	}
	if v, ok := kv[SettingAnnouncement]; ok {
		out.Announcement = v
	}
	if v := kv[SettingSignupBonus]; v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil && n >= 0 && n <= 1_000_000 {
			out.SignupBonus = n
		}
	}
	if v := kv[SettingTokenTTL]; v != "" {
		if n, err := strconv.Atoi(v); err == nil && n >= 1 && n <= 24*365 {
			out.TokenTTLHours = n
		}
	}
	if v := kv[SettingRegisterEnabled]; v != "" {
		out.RegisterEnabled = v == "1" || strings.EqualFold(v, "true")
	}
	if v := kv[SettingPackages]; v != "" {
		var list []models.PointPackage
		if err := json.Unmarshal([]byte(v), &list); err == nil && len(list) > 0 {
			out.Packages = list
		}
	}
	return out, nil
}
