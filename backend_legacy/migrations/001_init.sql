-- AI Studio 数据库迁移脚本 001
-- 说明：main.go 会通过 GORM AutoMigrate 自动建表，本脚本用于手动初始化数据库。
-- 手动执行：mysql -u root -p < backend/migrations/001_init.sql

CREATE DATABASE IF NOT EXISTS aistudio
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE aistudio;

-- 表结构由 GORM AutoMigrate 自动创建，无需在此重复定义。
-- 如需预置数据，可参考以下 INSERT（模型能力 JSON 由后端适配器实时下发）：

-- INSERT INTO ai_models (provider, task_type, display_name, capabilities_json, cost_per_unit, enabled, sort_order)
-- VALUES
--   ('openai', 'image', 'OpenAI DALL·E 3', '{}', 0.0, 1, 1),
--   ('flux', 'image', 'FLUX.1 [dev]', '{}', 0.0, 1, 2),
--   ('seedance', 'video', 'Seedance 视频生成', '{}', 0.0, 1, 3);
