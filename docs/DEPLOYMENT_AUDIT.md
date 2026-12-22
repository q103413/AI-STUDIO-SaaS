# AI Studio 第 13 轮 · 生产部署审计报告

> 生成时间：2026-12-22（UTC+8）
> 目标：将 AI Studio Workbench 从 Windows 原生开发模式改造为 Ubuntu 22.04 + Docker 生产系统，并部署到香港阿里云 ECS（8.218.133.122）。
> 原则：以源码与服务器实测为准；不破坏现有 Zabbix / RabbitMQ / Nginx 服务。

---

## 1. 执行摘要

- 服务器环境已实测完毕：Ubuntu 22.04.5 LTS、2 vCPU、3.5 GiB 内存（**可用约 1.5 GiB，无 Swap**）、40 GB 磁盘（可用 30 GB）、Docker 29.10.1 + Compose v5.8.1。
- 项目源码审计完毕：后端 Go 1.23 + Gin（7 张表 / 39 接口 / 进程内 Worker），前端 Vue3 + Vite（无 vue-router，`ui.view` 驱动，API 走同源相对路径 `/api`、`/media`，SSE 走 `/api/events?token=`）。
- **关键结论**：代码架构已具备容器化条件，但存在若干必须在生产环境修复的安全项（固定 AUTH_SECRET、demo 管理员、模拟充值、CORS `*` 等）。
- **最大风险是内存**：现有容器已占用约 1.3 GiB，新增 MySQL + Redis + API + 前端静态预计再加 600–700 MiB，必须对 MySQL / Redis / API 设资源限制，否则无 Swap 场景下有 OOM 风险。

---

## 2. 服务器环境检查报告（只读，未改动任何服务）

### 2.1 系统

| 项 | 实测值 |
|---|---|
| 系统 | Ubuntu 22.04.5 LTS（x86_64，KVM 虚拟机） |
| 内核 | 5.15.0-198-generic |
| CPU | 2 vCPU（Intel Xeon Platinum，1 核 2 线程） |
| 内存 | 3.5 GiB（used 1.7 GiB / **available 1.5 GiB**） |
| Swap | **无** |
| 磁盘 | /dev/vda3 40 GB（used 7.8 GB / avail 30 GB） |
| Docker | Server 29.10.1 |
| Compose | v5.8.1 |

### 2.2 现有容器（必须保留，不得删除/重建）

| 容器 | 镜像 | 状态 | 端口 | 内存占用 |
|---|---|---|---|---|
| zabbix-web | zabbix/zabbix-web-nginx-mysql:ubuntu-6.4 | healthy | 8080 | 84 MiB |
| zabbix-server | zabbix/zabbix-server-mysql:ubuntu-6.4 | up | 10051 | 371 MiB |
| zabbix-agent | zabbix/zabbix-agent:ubuntu-6.4 | up | 10050 | 15 MiB |
| zabbix-mysql | mysql:8.0 | up | 内部 3306 | **713 MiB** |
| nginx | nginx | up | 80 / 443 | 4 MiB |
| rabbitmq | rabbitmq:3.13-management | up | 5672 / 15672 | 114 MiB |

### 2.3 现有网络与卷

- 网络：`bridge`、`host`、`none`、`zabbix_default`（zabbix 四容器都在 `zabbix_default`，172.18.0.0/16）。
- 卷：`rabbitmq_data`、`zabbix_mysql_data`、`zabbix_zabbix_alertscripts`，另有两个匿名卷。
- `docker system df`：镜像 2.73 GB，容器 14 MB，卷 1.05 GB，构建缓存 0。

### 2.4 现有 Nginx 关键事实（影响接入方案）

- 现有 `nginx` 容器是**官方默认配置**：`/etc/nginx/conf.d/default.conf` 仅 `listen 80` + `root /usr/share/nginx/html`（默认欢迎页），`nginx.conf` 为默认模板。
- **无任何配置挂载**（`docker inspect nginx` 的 Mounts 为空）；**无 SSL 证书目录**（无 `/etc/nginx/ssl`、无 `/etc/nginx/certs`）；重启策略为 `no`（手动 `docker run`）。
- 虽映射了宿主机 `443`，但容器内并未 `listen 443`，因此 **HTTPS 目前实际不可用**。
- 结论：接入 AI Studio 时采用「`docker cp` 写入站点配置 + `nginx -t` + `nginx -s reload`」的**不重建容器**方式；当前无真实域名与证书，先用 **IP + HTTP** 验证，HTTPS 待域名/证书到位后再补，绝不伪造 HTTPS 已上线。

### 2.5 端口占用（`ss -lntup`）

- 已监听：22（sshd）、80/443（nginx docker-proxy）、8080（zabbix-web）、10050/10051（zabbix）、5672/15672（rabbitmq）、53（systemd-resolve）。
- **公网未暴露 3306 / 6379**（符合约束）。

---

## 3. 项目代码架构审计

### 3.1 后端（Go 1.23 + Gin）

- 模块：`aistudio/backend`；依赖：gin、gin-contrib/cors、go-sql-driver/mysql、go-redis/v9、jwt 无（自研 HMAC-SHA256 令牌 `internal/auth`）、godotenv、google/uuid。
- 入口 `backend/cmd/server/main.go` 启动顺序：加载配置 →（可选）Bootstrap 建库建账号 → 连 MySQL → `EnsureSchema`（内嵌 `schema.sql`，全部 `CREATE TABLE IF NOT EXISTS`，可重复执行）→ `seed.Ensure`（模型）+ `seed.EnsureDemoUser`（demo 账号）→ Redis ping → media（storage + ffmpeg）→ 适配器注册 → SSE Hub → 队列/锁 → Agent → **进程内 Worker** → 重启后把 queued 任务重新入队 → HTTP server + 优雅退出（SIGTERM/SIGINT，5s shutdown）。
- **Worker 是进程内 goroutine**（`internal/worker`），不是独立服务；**无需单独部署 Worker 容器**。
- 7 张表：`ai_models` / `ai_users` / `ai_point_logs` / `ai_settings` / `ai_projects` / `ai_jobs` / `ai_assets`。
- 迁移机制：**无版本化 migrations 目录**，靠「内嵌 DDL + 启动时自动建表 + 幂等 seed」。生产初始化**只用** `schema.sql`（`CREATE TABLE IF NOT EXISTS`），**严禁**执行 `deploy/seed-data.sql`（内含 `DROP TABLE` + 演示数据）。
- 接口：`/api` 前缀 39 个；静态媒体由后端 `r.Static("/media", StorageDir)` 托管；`/api/health` 返回 mysql/redis/ffmpeg/providers 状态。
- 存储：本地目录 `STORAGE_DIR`（子目录 `out/`、`ref/`），随机文件名 + 时间分月目录；视频封面用 ffmpeg 抽帧。

### 3.2 前端（Vue3 + Vite + TS + Tailwind + Pinia）

- 依赖：vue 3.5、pinia、three@0.188、konva@10、@vue-flow、marked + highlight.js、@mkkellogg/gaussian-splats-3d@0.4.7、lucide-vue-next。
- **无 vue-router**：靠 `stores/ui.ts` 的 `ui.view`（12 视图）切换；`App.vue` 用 `defineAsyncComponent` 按需加载。
- API 客户端 `src/api/index.ts`：所有请求走**相对路径** `/api/...`、`/media/...`；token 存 `localStorage['aistudio.token']`，`Authorization: Bearer`；SSE 走 `EventSource('/api/events?token=...')`。
- 构建：`vite build`（target es2020）；**无任何 API Key 编译进前端**（vite 无 Key 注入）。
- 静态资源：`public/heroes/*.jpg`、`public/thumbs/*.jpg`、`public/splats/demo.splat`（3DGS 示例，约 937 KB）。

### 3.3 关键运行依赖

| 依赖 | 用途 | 生产方案 |
|---|---|---|
| MySQL 8.0 | 主数据 | 独立容器 `ai-studio-mysql`（不碰 zabbix-mysql） |
| Redis | 队列 `ai:jobs:queue` + 分布式锁 | 独立容器 `ai-studio-redis`（不碰 RabbitMQ） |
| FFmpeg/ffprobe | 视频合成、抽帧封面、mock 引擎 | 打入后端镜像 |
| Nginx | 反代 + 静态托管 | **复用现有 nginx**，新增站点配置 |

---

## 4. 生产安全审计（必须修复项）

按严重程度排序，均已在部署方案中落实对应处理。

| # | 问题 | 位置 | 严重度 | 生产处理 |
|---|---|---|---|---|
| S1 | 固定 `AUTH_SECRET=ai-studio-local-dev-secret-change-me` | `config.go` 默认值 / `.env.example` | 高 | 部署时注入 `openssl rand -hex 32` 随机值 |
| S2 | 启动时固定创建 `demo/demo123456` 管理员 | `seed/seed.go EnsureDemoUser` | 高 | 生产模式 `APP_ENV=production` 时**禁用**该 seed，改用「首个管理员由部署脚本用环境变量创建」 |
| S3 | `POST /api/points/recharge` 无支付校验直接加积分 | `api/points.go rechargeHandler` | 高 | 生产模式禁用该接口（返回 403），杜绝模拟充值换真实积分 |
| S4 | CORS `AllowOrigins: ["*"]` | `api/router.go` | 中 | 生产读 `CORS_ORIGIN` 环境变量限定域名 |
| S5 | Mock Provider 默认开启 | `config.go MOCK_ENABLED=true` | 中 | 生产保留 mock 仅作「DEMO 演示」，前端按 `provider_ready=false` 明确标注 Preview/未接入，不虚报成功 |
| S6 | 上传文件扩展名未白名单（`filepath.Ext` 直接拼接，存在路径穿越/任意扩展名写入风险） | `api/handlers.go uploadAssetHandler` + `media.go` | 中 | 对扩展名做白名单 + 清洗 |
| S7 | SSE `project_id` 未校验归属（越权订阅他人项目事件） | `api/events.go` | 低 | 校验 project_id 归属 |
| S8 | `.env.example` 明文 MySQL 密码 + 固定 AUTH_SECRET 入库 | 仓库 | 低 | 生产用独立 `.env.production`（不入库），示例文件改为占位符 |
| S9 | `deploy/seed-data.sql` 含 `DROP TABLE` + 演示数据 | 仓库 | 高 | **严禁生产导入**；仅作本地/历史快照 |
| S10 | git 追踪 `backend/bin/*.exe`、`frontend/dist/`（50 文件）、`backend/storage/out/`（12 个用户文件） | 仓库 | 低 | 补 `.gitignore`，`git rm --cached` 清理追踪（不动历史） |

**已核实的安全事实（无需改）**：
- 密码 bcrypt（cost 10）存储；令牌 HMAC-SHA256；`requireAuth` 同时支持 `Bearer` 与 SSE `?token=`；越权读写返回 403（projects/jobs/assets/agent 均校验归属）；后台 `requireAdmin`。
- git 历史中**未发现**服务器密码、真实 API Key（`sk-...`）、`.env` 文件（只有 `.env.example`）。

---

## 5. 资源与容量评估（重点）

- **内存是最紧约束**：现有容器合计约 1.30 GiB，`free -h` 可用仅 1.5 GiB，且**无 Swap**。
- 新增 AI Studio 预计占用（含限制）：
  - `ai-studio-mysql`：约 350–450 MiB（`--innodb-buffer-pool-size=128M --max-connections=50`，容器内存上限 512 MiB）
  - `ai-studio-redis`：约 30 MiB（`maxmemory 64mb noeviction`，队列数据禁淘汰）
  - `ai-studio-api`（Go + ffmpeg 子进程）：约 100–200 MiB（容器上限 512 MiB）
  - `ai-studio-frontend`（nginx 静态）：约 15–20 MiB
  - **合计约 500–700 MiB**，部署后可用内存余量约 0.8 GiB，可行但需持续关注；`docker stats` 将纳入健康检查。
- 磁盘 30 GB 可用，足够（生成产物按月归档，备份保留策略见部署脚本）。

---

## 6. 目标部署架构

```text
                        ┌────────────────────────── 现有 nginx（80/443，不重建）──┐
                        │  default.conf（保留）                                    │
浏览器 ── HTTP/HTTPS ──▶│  ai-studio.conf（新增站点：/ → frontend，/api → api，  │
                        │                   /media → api，SSE buffering off）     │
                        └───────────────┬─────────────────────────────────────────┘
                                        │ 加入 ai-studio 网络
        ┌───────────────────────────────┼──────────────────────────────┐
        │  网络：ai-studio_net（bridge，不映射公网 3306/6379）          │
   ┌────▼────┐   ┌────▼─────┐   ┌───────▼────────┐   ┌────────▼───────┐
   │frontend │   │  api     │   │  mysql          │   │  redis         │
   │nginx静态│──▶│ Go:8080  │──▶│ 独立库 aistudio │   │ 队列 + 锁      │
   └─────────┘   │ +ffmpeg  │   │ Volume 持久化    │   │ AOF 持久化     │
                 │ +Worker  │   └────────────────┘   └────────────────┘
                 └────┬─────┘
                      │ 挂载 storage Volume（用户生成文件持久化）
```

- 部署根目录 `/opt/ai-studio/`：`app/ deploy/ config/ data/ storage/ backups/ logs/ scripts/`。
- 不新建绑定 80/443 的 Nginx 容器；不映射公网 3306/6379；不把 RabbitMQ 当 Redis 用。

---

## 7. 待用户确认的关键决策点

1. **域名**：当前无真实域名，先用 `http://8.218.133.122` 验证部署；HTTPS 需你提供域名 + 证书（或 DNS 接入后可申请 Let's Encrypt）。现阶段**不伪造 HTTPS 成功**。
2. **真实模型 API Key / 支付**：未接入的真实模型与支付会如实标注 `DEMO / Preview`，不通过 mock 充值产生真实积分；这些接入信息待你后续提供。
3. **远程仓库 URL 不一致**：本机 clone 的 `origin` 指向 `https://github.com/q103413/AI-STUDIO-SaaS.git`（分支 `main`），与你在需求里写的 Gitee `ForGlory/ai-studio`（历史走 `master`）不一致。代码内容（HEAD=`aaed20b`）与 12 轮完整状态一致，不影响部署；但**部署文件的提交目标**需你确认推送到哪个仓库/分支。
4. **内存策略**：默认方案为「对新容器设资源限制 + 不修改任何现有服务」。若后续内存告警，再另行评估（不会擅自停用 Zabbix/RabbitMQ）。
