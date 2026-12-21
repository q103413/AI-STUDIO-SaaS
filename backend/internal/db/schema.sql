-- AI Studio Workbench 本地 MySQL 初始化脚本（Windows 原生 MySQL 8.0）
-- 用法： mysql -uroot -p < backend\migrations\001_init.sql

CREATE TABLE IF NOT EXISTS ai_models (
  id                VARCHAR(64)   NOT NULL COMMENT '内部模型ID',
  provider          VARCHAR(32)   NOT NULL COMMENT '适配器提供方: mock/openai/ark/kling/comfyui',
  upstream_model    VARCHAR(128)  NOT NULL DEFAULT '' COMMENT '上游真实模型名',
  task_type         VARCHAR(16)   NOT NULL COMMENT 'image | video',
  display_name      VARCHAR(128)  NOT NULL,
  description       VARCHAR(512)  NOT NULL DEFAULT '',
  capabilities_json JSON          NOT NULL COMMENT '能力描述，前端据此动态渲染表单',
  cost_per_unit     DECIMAL(12,4) NOT NULL DEFAULT 0,
  currency          VARCHAR(8)    NOT NULL DEFAULT 'CNY',
  enabled           TINYINT(1)    NOT NULL DEFAULT 1,
  sort_order        INT           NOT NULL DEFAULT 100,
  created_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_task (task_type, enabled, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_users (
  id            VARCHAR(36)  NOT NULL,
  username      VARCHAR(64)  NOT NULL COMMENT '登录名，唯一',
  email         VARCHAR(128) NULL,
  password_hash VARCHAR(120) NOT NULL COMMENT 'bcrypt',
  nickname      VARCHAR(64)  NOT NULL DEFAULT '',
  role          VARCHAR(16)  NOT NULL DEFAULT 'user' COMMENT 'user | admin',
  points        BIGINT       NOT NULL DEFAULT 0 COMMENT '积分余额',
  status        TINYINT      NOT NULL DEFAULT 1 COMMENT '1 正常 / 0 停用',
  last_login_at DATETIME     NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_point_logs (
  id            VARCHAR(36) NOT NULL,
  user_id       VARCHAR(36) NOT NULL,
  delta         BIGINT      NOT NULL COMMENT '正数入账 / 负数扣费',
  balance_after BIGINT      NOT NULL,
  kind          VARCHAR(24) NOT NULL COMMENT 'signup_bonus | recharge | consume | refund',
  reason        VARCHAR(255) NOT NULL DEFAULT '',
  job_id        VARCHAR(36) NULL,
  created_at    DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user_time (user_id, created_at),
  KEY idx_job (job_id, kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_settings (
  k          VARCHAR(64) NOT NULL COMMENT '配置键',
  v          TEXT        NULL COMMENT '配置值（字符串，JSON 键自行序列化）',
  updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (k)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_projects (  id               VARCHAR(36)  NOT NULL,
  user_id          VARCHAR(64)  NOT NULL DEFAULT 'local-user',
  title            VARCHAR(200) NOT NULL,
  agent_state_json JSON         NULL COMMENT 'Agent 分镜/意图状态',
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_user (user_id, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_jobs (
  id                   VARCHAR(36)  NOT NULL,
  project_id           VARCHAR(36)  NULL,
  parent_job_id        VARCHAR(36)  NULL,
  model_id             VARCHAR(64)  NOT NULL,
  provider             VARCHAR(32)  NOT NULL,
  task_type            VARCHAR(16)  NOT NULL DEFAULT 'image',
  provider_request_id  VARCHAR(128) NOT NULL DEFAULT '',
  status               VARCHAR(16)  NOT NULL DEFAULT 'queued',
  prompt               TEXT         NOT NULL,
  negative_prompt      TEXT         NULL,
  params_json          JSON         NULL,
  ref_images_json      JSON         NULL,
  result_url           TEXT         NULL,
  result_urls_json     JSON         NULL,
  thumb_url            TEXT         NULL,
  error_msg            TEXT         NULL,
  progress             INT          NOT NULL DEFAULT 0,
  cost_actual          DECIMAL(12,4) NOT NULL DEFAULT 0,
  cancel_requested_at  DATETIME     NULL,
  upstream_cancel_status VARCHAR(32) NULL,
  created_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  started_at           DATETIME     NULL,
  finished_at          DATETIME     NULL,
  PRIMARY KEY (id),
  KEY idx_project (project_id, created_at),
  KEY idx_status (status, created_at),
  KEY idx_provider_req (provider_request_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_assets (
  id         VARCHAR(36)  NOT NULL,
  project_id VARCHAR(36)  NULL,
  job_id     VARCHAR(36)  NULL,
  asset_type VARCHAR(16)  NOT NULL DEFAULT 'image' COMMENT 'image | video | audio | ref',
  tag        VARCHAR(32)  NOT NULL DEFAULT 'output' COMMENT 'output | character | scene | style | ref',
  url        TEXT         NOT NULL,
  thumb_url  TEXT         NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_project (project_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
