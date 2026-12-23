# AI Studio Workbench · 项目全量记忆（交接 / 还原手册）

## 第 14 轮 · 浏览器创作空间

更新于 2026-12-23。下面的早期记录保留各轮实现背景。当前使用方式见 [创作指南](CREATIVE_STUDIOS.md)，发布注意事项见 [部署手册](DEPLOY.md)。

- `App.vue` 负责入口和懒加载，`stores/ui.ts` 维护视图与跨页导入。新增 `#demo`、`#board`、`#motion` 三种入口。访问带参数的光影链接时，`labs/recipe.ts` 只读取允许的字段并校验范围。
- `api/experience.ts` 提供浏览器访客项目、素材、任务与规则分镜。未登录访客不持有账号令牌，不接入账号事件流。真实账号继续使用原来的 API、积分和队列。
- `components/home/Showreel.vue` 和 `Inspiration.vue` 提供七组主视觉与二十七个模板。场景模板追加在对应场景末尾，保留既有模板编号。
- `labs/sculpture.ts` 负责空间曲线，`labs/encode.ts` 将 VP8 关键帧按时间戳封装为 WebM。编码完成后验证可解码性与时长。导出与录屏速度无关。
- `labs/collage.ts` 负责版式、图片裁切和取色。`labs/local.ts` 与 `Shelf.vue` 读写 IndexedDB。只有主动保存的光影静帧和动效带有可重建参数，拼贴保存为合成图。
- 本轮无需数据库迁移。新增前端依赖见锁文件。回归脚本为 `scripts/smoke-studios.py`，使用隔离的 Chrome 上下文。

## 历史交接记录


> 这份文档的唯一目的：**换一台机器、换一个人、过半年回来，只看这一个文件就能把这个项目完整跑起来并继续迭代。**
> 最后更新：2026-12-22（第 1～12 轮迭代全部完成，第 12 轮含 3D Model Studio / AI Canvas / Astra / Multimodal Lab / AI Director / 3D World Studio 六模块）。命令、端口、账号、坑点都以本文为准；与代码冲突时以代码为准，并回来更新本文。

---

## 1. 项目是什么

一个**本地全栈 AI 创作工作台**：图片 / 视频 / 文档三类生成任务 + 场景模板库 + Agent 分镜 + 用户注册登录 + 积分计费 + 管理后台，深色专业创作工具风格。

- 后端：Go 1.23 + Gin + MySQL 8 + Redis + ffmpeg，本地队列 + SSE 实时推送
- 前端：Vue 3 + Vite 5 + TypeScript + Tailwind + Pinia，三栏工作台
- 部署形态：**Windows 原生，无 Docker**。三方大模型 Key 全部留空，由使用者在 `.env` 里自己填；不填也能用「本地模拟」引擎跑通整条链路。
- 访问：前端 `http://127.0.0.1:5173`，后端 `http://127.0.0.1:8080`
- 演示账号：`demo` / `demo123456`（admin）

---

## 2. 本机运行环境（已实测）

| 组件 | 版本 | 路径 / 说明 |
| --- | --- | --- |
| OS | Windows（x64） | 默认 shell 是 **PowerShell 5.1**，没有 bash / winget |
| Go | go1.23.4 windows/amd64 | `C:\Program Files\Go\bin\go.exe` |
| Node / npm | v22.24.0 / 10.9.9 | `C:\dev\nodejs` |
| MySQL | 8.0.28 | `C:\dev\mysql`，**独立实例服务名 `MySQL-AIStudio`，端口 3307**（避开已存在的 MySQL80），库 `aistudio`，账号 `aistudio / aistudio_pass`，root 密码见 `C:\dev\mysql\credentials.txt` |
| Redis | 8.12.2 | `C:\aistudio\tools\redis\redis-8.12.2`，端口 6379，无密码 |
| ffmpeg / ffprobe | N-130365 (2026-12-20) | `C:\dev\ffmpeg\bin` |
| nginx | 1.28.0 | `C:\dev\nginx`（可选，生产态托管 `frontend\dist` + 反代 `/api`、`/media`） |
| Git | 2.56.1 | 代码仓库 `https://gitee.com/ForGlory/ai-studio.git` |

端口占用（均在监听即代表服务健康）：

| 端口 | 用途 | 当前进程（记录时） |
| --- | --- | --- |
| 8080 | Go 后端 | `ai-studio-server.exe` PID 20776 |
| 5173 | Vite dev | node PID 19152 |
| 3307 | MySQL | PID 21284 |
| 6379 | Redis | 项目内 `tools\redis\redis-8.12.2\redis-server.exe --port 6379` |

> 本机还装了一个 **Windows 服务 `Redis_Studio01`（`C:\redis`，监听 6380）**，跟项目用的 6379 不是一回事，看到"redis-server 进程在跑但 6379 连不上"就是它，别去停它。项目 Redis 掉了用 `scripts\start-all.ps1` 或直接 `Start-Process tools\redis\redis-8.12.2\redis-server.exe -ArgumentList '--port 6379' -WorkingDirectory (Split-Path $exe)` 拉起来，`/api/health` 里 `redis.ok` 应为 true。

> 每个新开的 PowerShell 进程都要自己前置 PATH，例如：
> `$env:Path = 'C:\Program Files\Go\bin;C:\dev\nodejs;C:\dev\mysql\bin;C:\dev\ffmpeg\bin;' + $env:Path`

---

## 3. 目录地图

```
C:\aistudio
├─ backend\                  Go 后端（module aistudio/backend）
│  ├─ cmd\server\main.go     入口
│  ├─ internal\
│  │  ├─ config\             读 .env（godotenv）
│  │  ├─ db\                 连接池 + schema.sql（自动建表）
│  │  ├─ models\             Model / User / Project / Job / Asset / Settings / Admin* 结构体
│  │  ├─ store\              所有 SQL：store.go、users.go、admin.go、settings.go
│  │  ├─ adapters\           厂商适配器：mock / openai / ark / kling / comfyui / llm + registry
│  │  ├─ queue\              Redis 队列
│  │  ├─ worker\             任务执行器（状态机 + 落盘 + SSE）
│  │  ├─ sse\                Hub（按项目广播）
│  │  ├─ lock\               Redis 分布式锁
│  │  ├─ auth\               HMAC 令牌签发/校验
│  │  ├─ media\              封面抽帧、媒体元信息（ffmpeg）
│  │  ├─ agent\              分镜规划（prompt → shots）
│  │  ├─ seed\               种子数据（11 个模型 + demo 账号，只补缺失）
│  │  └─ api\                router / handlers / jobs / points / auth / admin / events
│  ├─ bin\ai-studio-server.exe   后端可执行文件（**已入库**，14.6MB，可直接跑；改代码后自行重新 build 覆盖）
│  └─ storage\               产物与上传（**已入库**，12 个文件 8.4MB）：images / videos / docs / refs / thumbs
├─ frontend\                 Vue3 前端
│  ├─ src\views\             AuthView / Workbench / AdminView / HomeView / AgentStudio / Gallery
│  ├─ src\components\        业务组件（见 §9）+ admin\ 五个子页 + agent\（WorkflowNode/InspectorPanel/RunPanel）+ gallery\（GalleryCard/GalleryDetail/AssetManager）
│  ├─ src\stores\            auth / workbench / sse / ui / admin / workflow / me
│  ├─ src\data\              scenarios.ts（8 场景 25 模板）、heroes.ts（大图文案）、workflowDefs.ts（节点主题/面板）
│  ├─ src\types\             index.ts、workflow.ts（工作流数据模型）
│  ├─ public\heroes\         8 张场景主视觉 1600×900 jpg（入库）
│  ├─ public\thumbs\         17 张示例库预览图 640×480 jpg（入库）
│  └─ dist\                  构建产物（**已入库**，2.3MB，nginx 可直接指到这里）
├─ scripts\                  dev-backend.ps1 / dev-frontend.ps1 / start-all.ps1 / stop-all.ps1
├─ deploy\nginx.conf         生产反代示例
├─ deploy\seed-data.sql      数据库快照（结构 + 数据，59 行，见 §6.1）
├─ .trae\rules\project_rules.md   早期协作规则
├─ backend_legacy\           第 0 轮原型后端（保留参考，不参与构建）
├─ frontend_legacy\          第 0 轮原型前端（保留参考，不参与构建）
├─ tools\                    redis / mysql / nginx / ffmpeg 本地二进制（1.3GB，**不入库**）；`make-thumbs.ps1` + `README.md` 已入库
├─ go.zip / mysql.zip / redis.zip / nginx.zip   离线安装包（340MB，**不入库**）
├─ .env                      真实配置，含密钥（**不入库**，克隆后复制 .env.example 改名即可）
├─ .env.example              配置模板（入库）
├─ README.md                 使用说明（入库）
├─ AGENTS.md                 开发铁律与踩坑（入库，改代码前必读）
└─ docs\PROJECT_MEMORY.md    本文档
```

---

## 4. 从零还原（新机器）

1. **装运行时**：Go 1.23+、Node 20+、MySQL 8（独立实例，端口 3307）、Redis 7/8、ffmpeg（进 PATH）。
2. **建库建号**（若 `MYSQL_ADMIN_DSN` 已配，后端会自动建）：
   ```sql
   CREATE DATABASE aistudio DEFAULT CHARSET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'aistudio'@'%' IDENTIFIED BY 'aistudio_pass';
   GRANT ALL ON aistudio.* TO 'aistudio'@'%';
   ```
3. **配置**：`copy .env.example .env`，按需填 `MYSQL_DSN` / `REDIS_ADDR` / 各家 Key。`AUTO_MIGRATE=true` 会自动跑 `internal/db/schema.sql`。
4. **起后端**：
   ```powershell
   cd C:\aistudio\backend
   $env:GOPROXY='https://goproxy.cn,direct'
   go build -o bin\ai-studio-server.exe .\cmd\server
   .\bin\ai-studio-server.exe        # 或 scripts\start-all.ps1 后台起
   ```
5. **起前端**：
   ```powershell
   cd C:\aistudio\frontend
   npm install
   npm run dev                       # 5173，代理 /api、/media 到 8080
   ```
6. **首次登录**：`demo / demo123456`（种子会自动建这个账号并提为 admin，赠送 300 积分）。
   - 想连**原有数据**（3 个账号 + 4 个项目 + 10 条任务 + 8 条资产 + 11 条流水 + 后台配置）一起还原，导入 `deploy\seed-data.sql` 即可，见 §6 末尾。
7. **验证链路**：左侧选「本地模拟 · 图像引擎」→ 中栏顶部场景大图点「套用」→ 生成，能在画布出图、资产库出现条目、积分 -5。
8. **生产态（可选）**：`npm run build` 生成 `frontend\dist`，用 `deploy\nginx.conf` 反代 8080，或用 `npm run preview`。
9. **改完必须验证**：后端 `go build` + 重启进程；前端 `npm run typecheck` + `npm run build`。

一键脚本：`scripts\start-all.ps1`（检查 MySQL/Redis → 起后端 → 起前端）、`scripts\stop-all.ps1`。

---

## 5. 配置项（.env）

| 键 | 说明 | 当前值 |
| --- | --- | --- |
| `APP_PORT` | 后端端口 | `8080` |
| `APP_ENV` | dev / prod | `dev` |
| `APP_PUBLIC_BASE` | 产物 URL 前缀（`/media/...` 拼在前面） | `http://127.0.0.1:8080` |
| `MYSQL_DSN` | 业务库连接串 | `aistudio:aistudio_pass@tcp(127.0.0.1:3307)/aistudio?parseTime=true&charset=utf8mb4&loc=Local` |
| `MYSQL_ADMIN_DSN` | 首次自动建库用的管理员串，建好可留空 | 空 |
| `AUTO_MIGRATE` | 启动自动建表 | `true` |
| `REDIS_ADDR` / `REDIS_PASSWORD` / `REDIS_DB` | 队列与锁 | `127.0.0.1:6379` / 空 / `0` |
| `STORAGE_DIR` | 产物目录（相对启动目录，`backend\storage`） | `storage` |
| `FFMPEG_BIN` / `FFPROBE_BIN` | 媒体工具（在 PATH 里就写名字） | `ffmpeg` / `ffprobe` |
| `ARK_API_KEY` / `ARK_BASE_URL` | 火山方舟（Seedream 图 / Seedance 视频） | 空 / `https://ark.cn-beijing.volces.com/api/v3` |
| `OPENAI_API_KEY` / `OPENAI_BASE_URL` | OpenAI Images 协议（gpt-image-1、FLUX 中转） | 空 / `https://api.openai.com/v1` |
| `KLING_ACCESS_KEY` / `KLING_SECRET_KEY` / `KLING_BASE_URL` | 可灵（AK/SK 换 HS256 JWT） | 空 / 空 / `https://api-beijing.klingai.com` |
| `COMFYUI_BASE_URL` | 本地 ComfyUI（需自己先启动） | `http://127.0.0.1:8188` |
| `MOCK_ENABLED` | 本地模拟引擎开关（免 Key） | `true` |
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` | 文档生成（OpenAI Chat Completions 兼容，留空回落 `OPENAI_*`） | 空 / `https://api.openai.com/v1` / `gpt-4o-mini` |
| `AUTH_SECRET` | 令牌签名密钥（HMAC-SHA256），改了旧令牌全失效 | `ai-studio-local-dev-secret-change-me` |
| `AUTH_TOKEN_TTL_HOURS` | 令牌有效期（可被后台系统配置覆盖） | `168` |
| `SIGNUP_BONUS_POINTS` | 注册赠送积分（可被后台覆盖） | `300` |

> **铁律**：密钥只写 `.env`，`.env` 已在 `.gitignore` 里，禁止写进代码、前端、文档、提交历史。

---

## 6. 数据库（库 `aistudio`，7 张表）

| 表 | 关键字段 | 作用 |
| --- | --- | --- |
| `ai_models` | `id`(内部 id，如 `seedream-4`)、`provider`、`upstream_model`、`task_type`(`image|video|doc`)、`display_name`、`capabilities_json`、`cost_per_unit`(人民币/次)、`enabled`、`sort_order` | 模型注册表，前端表单完全由 `capabilities_json` 动态渲染 |
| `ai_users` | `id`、`username`(唯一)、`password_hash`(bcrypt)、`nickname`、`role`(`user|admin`)、`points`、`status`(1/0)、`last_login_at` | 账号 + 余额 |
| `ai_point_logs` | `delta`、`balance_after`、`kind`(`signup_bonus|recharge|consume|refund|adjust`)、`reason`、`job_id` | 积分流水（对账唯一依据） |
| `ai_settings` | `k` / `v`（字符串，JSON 自行序列化） | 站点名、公告、注册开关、赠送积分、令牌时长、充值套餐 |
| `ai_projects` | `id`、`user_id`、`title`、`agent_state_json` | 项目 / 画布 |
| `ai_jobs` | `status`、`prompt`、`params_json`、`ref_images_json`、`result_url(_s)`、`thumb_url`、`error_msg`、`progress`、`cost_actual`、`cancel_requested_at`、`provider_request_id` | 生成任务 + 状态机 |
| `ai_assets` | `asset_type`(`image|video|audio|ref`)、`tag`(`output|character|scene|style|ref`)、`url`、`thumb_url` | 资产库（生成产物 + 上传素材） |

当前数据量（2026-12-21）：用户 3、项目 4、任务 10、资产 8、模型 11、流水 11、配置 6。

默认配置值（`ai_settings`，后台可改）：

- `site_name="AI Studio Workbench"`
- `announcement="本周上新「漫剧分镜」模板与视频首尾帧，积分不足可到后台充值"`
- `register_enabled=true`、`signup_bonus_points=300`、`token_ttl_hours=168`
- `recharge_packages`：`starter 体验包 1000/¥9.9`、`creator 创作包 5000/¥45 最受欢迎`、`studio 工作室 20000/¥168`

### 6.1 数据快照 `deploy\seed-data.sql`（已入库）

仓库里带了一份 2026-12-22 的库快照：mysqldump 8.0.28 导出，UTF-8 无 BOM，`--no-create-db --complete-insert --skip-extended-insert`（每行一条 INSERT，方便 diff 和手改），文件头有导入说明。内容 = 7 张表结构 + 59 行数据（与上表数据量一致）。

```powershell
# 库已存在时直接覆盖式还原（脚本内有 DROP TABLE IF EXISTS）
& C:\dev\mysql\bin\mysql.exe --user=aistudio --password=aistudio_pass --port=3307 --host=127.0.0.1 --default-character-set=utf8mb4 aistudio -e "source C:/aistudio/deploy/seed-data.sql"
```

- 已在原库上做过一次「导出 → 导回」实测：7 表行数、3 个账号积分（2285/295/300）、中文公告与充值套餐 JSON、任务提示词中文全部一致，导完 `/api/health` 立刻恢复 `status=ok`。
- 只还原数据库，**不还原 `backend\storage` 里的文件**（未入库），所以老资产卡片有元数据但原文件打不开；新生成的任务不受影响。
- 想重新生成快照：`mysqldump --user=aistudio --password=aistudio_pass --port=3307 --host=127.0.0.1 --default-character-set=utf8mb4 --single-transaction --no-tablespaces --no-create-db --skip-add-locks --skip-extended-insert --complete-insert --result-file=deploy\seed-data.sql aistudio`（注意别用 PowerShell 的 `>` 重定向，PS 5.1 会写成 UTF-16）。

---

## 7. 后端要点

**分层**：`api`（HTTP）→ `store`（SQL）→ `models`（结构体）；`worker` 消费 `queue` 里的任务，调 `adapters`，写库并 `sse.Hub.Broadcast`。

**适配器接口**（`adapters/adapter.go`）：`Submit → Poll（或 webhook）→ Download`，统一产出 `Result{URLs, Thumb, Meta}`。

| provider | 模型 | 说明 |
| --- | --- | --- |
| `ark` | seedream-4 / seedance-1-pro | 火山方舟，图同步、视频异步轮询 |
| `openai` | gpt-image-1 / flux-1.1-pro | OpenAI Images 协议，BaseURL 可指向任意兼容网关 |
| `kling` | kling-image-v2 / kling-video-v2 | AK/SK 换 JWT |
| `comfyui` | comfy-local-sd | 本地 8188，需自行启动 |
| `llm` | llm-doc | Chat Completions 生成 Markdown |
| `mock` | mock-image / mock-video / mock-doc | 免 Key：程序化出图、ffmpeg 合视频、模板化 Markdown |

**任务状态机**：`queued → running → succeeded | failed | blocked`，可 `canceling → canceled`。终态不可逆：回调/轮询写库前先查当前状态，禁止把 `canceled` 覆盖成 `succeeded`；重试必须建新 `job_id`。

**积分**：
- `pointsPerYuan = 100`，`points = round(cost_per_unit × 100) × n`（图像按 `n` 倍乘，视频/文档 1 次）。
- 创建任务即预扣（`UPDATE ... WHERE points >= ?` 原子扣），入队失败立即退；任务 `failed/blocked/用户取消` 按 `job_id + kind=consume` 幂等退。
- 零价模型兜底：`mock` → 图 5 / 视频 15 / 文档 3；`comfyui` → 0；其他未知零价保底 1，避免无限刷。

**鉴权**：HMAC-SHA256 无状态令牌；`requireAuth` 解析后**再查库装载用户**，`status=0` 直接 403「账号已停用」；`requireAdmin` 要求 `role=admin`。SSE 用 `?token=` 传令牌。

**配置**：所有站点级配置只读 `ai_settings`（`api.loadSettings` 合并默认值），不读 `d.Cfg` 同名项；`seed.Ensure` 只插入缺失模型，绝不覆盖后台改过的字段。

---

## 8. 接口清单（前缀 `/api`）

**公开**

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/health` | 健康检查（含 DB / Redis / 各 provider 就绪） |
| GET | `/providers` | 厂商就绪状态 |
| GET | `/models` | 模型列表（含 capabilities） |
| POST | `/auth/register` | 注册（受 `register_enabled` 控制，送 `signup_bonus_points`） |
| POST | `/auth/login` | 登录 |
| GET | `/points/packages` | 充值套餐（读 `ai_settings`） |
| GET | `/settings/public` | 站点名 / 公告 / 是否开放注册 / 赠送积分 |

**需登录**

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/auth/me` | 当前用户 |
| POST | `/auth/logout` | 登出（无状态，前端清令牌） |
| GET | `/points/summary` | 余额 + 统计 |
| GET | `/points/logs` | 我的流水 |
| POST | `/points/recharge` | 模拟充值（写 `recharge` 流水） |
| GET/POST | `/projects`、`/projects/:id`(GET/PATCH/DELETE) | 项目 |
| GET/POST | `/jobs`、`/jobs/:id` | 任务创建 / 列表 / 详情 |
| POST | `/jobs/:id/cancel`、`/jobs/:id/retry` | 取消 / 重试 |
| GET/POST | `/assets`、`DELETE /assets/:id` | 资产库上传 / 列表 / 删除 |
| POST | `/agent/plan` | 分镜规划（prompt → shots） |
| GET | `/events?token=` | SSE：`job.created / job.updated / job.done / points.updated` |

**管理员**（`requireAuth + requireAdmin`，非 admin → 403）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/admin/overview` | 指标卡 + 近 7 天 + 模型用量 Top5 + 最近注册 |
| GET | `/admin/users` | 用户列表（搜索 / 角色 / 状态 / 分页） |
| GET | `/admin/users/:id` | 用户详情（含最近流水、最近任务） |
| PATCH | `/admin/users/:id` | 改昵称 / 邮箱 / 角色 / 状态 |
| POST | `/admin/users/:id/points` | 调整积分（写 `kind=adjust` 流水） |
| POST | `/admin/users/:id/password` | 重置密码 |
| DELETE | `/admin/users/:id` | 级联删号（assets→jobs→projects→point_logs） |
| GET | `/admin/logs` | 全局流水（类型 / 关键词过滤） |
| GET | `/admin/models`、`PATCH /admin/models/:id` | 模型启停 / 改名 / 改价 / 排序 |
| GET/PUT | `/admin/settings` | 系统配置读写 |

**安全兜底**（已实测）：不能停用/删除自己；不能降级/删除最后一个管理员；停用账号的旧令牌立即 403。

---

## 9. 前端要点

**技术**：Vue 3 `<script setup>` + TS + Pinia + Vue Router（`/` 单页，`ui.view` 切视图）+ Tailwind（自定义 `ink/brand/aqua/ok/warn/bad` 色板、`brand-grad`、`brand-grad-x`、`fade-up/pop/breathe/drift/sheen/float/float-slow/spin-slow/gradient-x/pulse-soft/toast-bar/beam` 动画、`glow-aqua/glow-warn` 阴影）。

**视图**（第 12 轮起 `App.vue` 用 `ui.view` 十二视图切换：`AuthView / AdminView / HomeView / Workbench / AgentStudio / Gallery / ModelStudio / CanvasView / AstraView / MultimodalView / DirectorView / GaussianStudio`，登录后默认 `home`；仍无 vue-router，靠 `ui.view` 驱动）
- `AuthView.vue`：未登录时的左右分栏登录/注册（`lg` 以下只留表单），注册页签受 `ui.registerEnabled` 控制；第 6 轮起左侧是「品牌 logo 光环 + 渐变大标题 + 8 场景大图马赛克（漂浮动画）+ 8/25/11 数字统计 + 三条亮点」，表单卡顶有流动渐变线，输入框 `group-focus-within` 图标变色。
- `HomeView.vue`（第 8 轮新增）：创作首页，登录后默认落地页。精简顶导航（logo + 积分胶囊 + 「进入工作台」+ 头像下拉[成就/充值/退出]）+ `HomeHero`（电影级 Hero）/ `HomeStats`（真实统计 + 最近使用）/ `StudioEntries`（第 12 轮起十创作入口：图像/视频/文档/Agent/3D 模型工坊/AI 画布/Astra/多模态实验室/AI 导演工作站/3D 世界工坊）/ `TemplateCarousel`（精选模板横滚）/ `RecentWorks`（最近创作画廊）+ 页脚；Teleport 挂 `PointsPanel`、`Achievements`。`onMounted` 调 `api.jobs({ limit: 60 })`（不传 project_id = 返回当前用户全部任务）算统计与最近作品。`enterStudio('agent')` 跳 `ui.goAgent()`，`enterStudio('modelstudio')` 跳 `ui.goModelStudio()`，`enterStudio('canvas')` 跳 `ui.goCanvas()`，`enterStudio('astra')` 跳 `ui.goAstra()`，`enterStudio('multimodal')` 跳 `ui.goMultimodal()`，`enterStudio('director')` 跳 `ui.goDirector()`，`enterStudio('gaussian')` 跳 `ui.goGaussian()`。
- `Workbench.vue`：三栏工作台（下方结构）。
- `AdminView.vue`：管理后台外壳，左导航 5 项 + 内容区，`返回创作工作台`。
- `AgentStudio.vue`（第 10 轮新增）：可视化工作流编辑器，见「Agent Studio / Creative Gallery」小节。
- `Gallery.vue`（第 10 轮新增）：作品画廊 + 素材资产管理中心，见「Agent Studio / Creative Gallery」小节。
- `ModelStudio.vue`（第 12 轮新增）：3D 模型工坊，Three.js 查看器，见「第 12 轮 · 3D Model Studio」小节。
- `CanvasView.vue`（第 12 轮新增）：AI 无限画布，Konva 图层编辑，见「第 12 轮 · AI Canvas」小节。
- `AstraView.vue`（第 12 轮新增）：GPT-6.3 Astra 多模态理解体验页，见「第 12 轮 · Astra」小节。
- `MultimodalView.vue`（第 12 轮新增）：多模态体验中心（图片/视频/音频理解 + 时间轴字幕），见「第 12 轮 · Multimodal Lab」小节。
- `DirectorView.vue`（第 12 轮新增）：AI 导演工作站（分镜/故事板/时间轴/场景/角色/镜头运动），见「第 12 轮 · AI Director」小节。
- `GaussianStudio.vue`（第 12 轮新增）：3D 世界工坊，Gaussian Splatting 真实渲染查看器，见「第 12 轮 · 3D World Studio」小节。

**工作台三栏**
- 左：功能模式（自由创作 / Agent 分镜）→ `ModelPicker` → `DynamicParamForm`（完全由 capabilities 渲染）→ 参考图槽。
- 中：**`ScenarioHero`（顶部场景大图）→ `ScenarioGallery`（场景库）→ `PromptComposer`（提示词 / 比例 / 风格 / 参考图 / 扣费预估）→ 画布工具条（类型筛选 + 关键词搜索 + 最新/最早排序 + 收藏筛选 + 生成中统计 + 条数 + 生成历史 + 全屏）→ `JobCard` 瀑布流**；Agent 模式下换成 `StoryboardPanel`。画布滚动超过 320px 右下角出现「回到顶部」按钮；画布卡片按 `created_at` 排序（默认最新优先）。
- 右：`AssetPanel` 资产库（tab + 搜索框、可拖到参考图槽、可删除、点图看大图）。
- 第 9 轮布局增强（纯前端）：左栏折叠（`md` 断点，桌面端 `PanelLeftClose` 收起，工具条出「展开模型」按钮）、右栏折叠（`xl` 断点）、全屏（`requestFullscreen`，失败 catch 提示）、生成历史抽屉（`historyOpen` 右滑出、倒序列表、状态点/类型/模型/提示词/时间，点成功项可预览）；收藏筛选（工具条星标按钮切「只看收藏」，任务收藏存 `localStorage['ai-studio-fav-jobs']`，与示例收藏 `ai-studio-fav-examples` 分开）。

**Agent Studio / Creative Gallery（第 10 轮，纯前端 + localStorage，后端零改动，任务状态机不动）**

- 依赖：`@vue-flow/core@1.48.1` + `background@1.3.2` / `controls@1.1.3` / `minimap@1.5.4`（经 npmmirror 安装，与 Vue 3.5.48 兼容）；Vue 由 `3.5.13` 升到 `3.5.48`。
- `types/workflow.ts`：`WorkflowNodeType`（start/input/prompt/llm/agent/image_gen/video_gen/doc_gen/output 共 9 种）、`NodeRunStatus`（waiting/running/success/failed/cancelled）、`WorkflowNodeData`、`NODE_CAPABILITIES`（能力边界：image/video/doc 标 `executable` 走 `POST /api/jobs`；llm/agent 标「后端未接/仅编排占位」；start/input/prompt/output 为纯前端逻辑节点）、`WFNode`（自定义 interface + `[key:string]:unknown`，不继承 `GraphNode`，规避 TS2589）、`WFEdge`、`Workflow`、`RunLog`。
- `stores/workflow.ts`（Pinia）：工作流 CRUD（`localStorage['ai-studio-workflows']`）、撤销/重做（快照栈 MAX_UNDO=50，`pushUndo` 在 add/remove/位置拖拽结束/connect 前）、BFS 分层自动布局、Agent 规划（`planWorkflow` 正则识别图片/视频/文档关键词 → 生成 Start→Input→Prompt→生成节点→Output 节点图，`autoLayout(false)` 避免重复入撤销栈）、执行（拓扑排序；start/input/prompt/output 标 success；llm/agent 标 failed+note 不假装成功；image/video/doc 真实调 `wb.submit` 提交 job + `waitJob` 轮询 `wb.jobs` 追真实状态，成功回填 `result_url` 到节点 output）。
- `components/agent/`：`WorkflowNode.vue`（`NodeProps<WorkflowNodeData>` 定义 props，Handle 按 inputs/outputs 渲染，状态徽标 + llm/agent「占位」标签）、`InspectorPanel.vue`（节点名/模型/提示词/需求描述/能力标注三态[真实后端接口/前端逻辑节点/未接后端]/执行结果）、`RunPanel.vue`（执行日志流 + 运行状态 + 耗时 + 清空）。
- `views/AgentStudio.vue`：Vue Flow **controlled 模式**（`:nodes="wf.nodes as any"` + `:apply-default="false"` + `@nodes-change` 手动 `applyNodeChanges`，避免 v-model 双重应用）+ Background/Controls/MiniMap/Panel 空态；左栏 240px（Agent 规划 + 我的工作流 + 节点面板 9 种，可折叠）、中央画布、右栏 280px（`xl` 断点才显示 InspectorPanel）、底部 RunPanel。
- `views/Gallery.vue`：作品/素材两 tab + 筛选 + Masonry `columns-2/3/4/5` 画廊 + 详情抽屉；独立加载 `api.jobs({limit:200})`（不传 project_id=当前用户全部任务）+ `api.assets()`，SSE 更新 allJobs/allAssets；收藏复用 `localStorage['ai-studio-fav-jobs']`。
- `components/gallery/`：`GalleryCard.vue`（图/视频/文档封面 + 时长 + hover 信息层 + 收藏 + 状态角标）、`GalleryDetail.vue`（高清预览/提示词/模型/参数/积分成本/时长/关联资产/下载/收藏/复制提示词/再次创作/重试/删除关联资产）、`AssetManager.vue`（上传 + 分类 tag 预设 `ref/reference 参考`、`output 输出`、角色/场景/风格/素材 + 筛选 chips + 搜索 + 批量选择 + 批量删除）。
- 后端能力边界（诚实处理，不假装支持）：后端**无** workflow 接口、**无** `DELETE /api/jobs/:id`（仅 cancel/retry）、assets 仅单值 `tag` 且无 patch/批量。→ 作品详情「删除」改为「删除关联资产」（按 `asset.job_id` 匹配前端循环 `api.deleteAsset`，任务记录保留）；AssetManager 改分类 `setAssetTag` 弹提示「分类在上传时确定，后端不支持修改」。
- 跳转：`stores/ui.ts` `view` 扩为六视图 + `goAgent()/goGallery()`；`TopBar` 加「Agent Studio」「画廊」导航按钮；`HomeView.enterStudio('agent')` 改 `ui.goAgent()`。

**关键组件**

| 组件 | 作用 |
| --- | --- |
| `ScenarioHero.vue` | 顶部大图：徽标行 + 大标题（场景 slogan + AI 角标）+ 一句话说明 + 三步流程 + 两个按钮（套用首模板 / 查看 N 个模板）+ 底部 8 场景胶片条；图上有 `.hero-beam` 扫光与 3 个 `.hero-spark` 光点 |
| `ScenarioGallery.vue` | 8 个场景卡片横向滑轨，`activeId` 高亮，`@mouseenter` 发 `preview`，点击发 `activate` + `open`（交给 `ExampleLibrary`），标题栏有「全部 N 个示例」入口 |
| `ExampleLibrary.vue` | 示例库弹层（第 5 轮）：四组标签筛选 + 搜索 + 预览图网格，点卡片发 `apply`，父组件转成 `onApplyScenario`。第 6 轮加：收藏（`localStorage['ai-studio-fav-examples']`，卡片右上角星标，`收藏 N` 按钮切「只看收藏」）、`手气不错` 随机按钮（从当前筛选结果随机挑一个）、`Esc` 关闭、footer 按条件显示「清空筛选」 |
| `PromptComposer.vue` | 提示词区、负向提示词折叠、快捷比例、风格胶囊、扣费预估、Ctrl+Enter 提交；第 6 轮加：`灵感`（随机填一条场景化示例句）、`润色`（本地规则补画质/结构关键词并前置风格）、`历史`（`localStorage['ai-studio-prompt-history']`，最多 10 条，提交时记录，可清空）、字数 `n/1000` + `maxlength=1000`、聚焦/拖拽时外层 `.composer-glow`/`.composer-drop`、整块可接收拖拽；第 9 轮加：`示例`（下拉展示当前类型示例句库，点击填入）、`清空`（一键清空提示词/负向词/风格） |
| `JobCard.vue` | 任务卡：进度 / 失败原因 / 重试 / 取消 / 下载 / 复制 / 用作参考 / 设为首尾帧 / 文档预览；第 6 轮起成功图片可点击、hover 操作栏有 `大图` 按钮，发 `preview(job)`；第 9 轮加：任务 ID（短 8 位 + 点击复制完整 id）、复制提示词按钮、收藏（发 `toggleFav`，父组件写 `localStorage['ai-studio-fav-jobs']`，星标 `fill-warn`） |
| `StoryboardPanel.vue` | Agent 分镜：brief → `api.plan` 拆镜头 → 逐镜头可编辑；第 9 轮加：画面预览占位（序号 + 比例）、时长 `spinbutton`（1–30s）、上移/下移（首尾禁用）、删除（至少保留 1 个）、`添加镜头`（复用末镜头时长与模型）；增删排序后 `renumber()` 重排 `index`，提交仍逐镜头各建一个 job（`parent_job_id` 关联），不整体提交 |
| `AssetPanel.vue` | 资产库：tab + 搜索；点图发 `preview(asset)`，hover 有「看大图 / 设为参考 / 删除」 |
| `CommandPalette.vue` | 第 6 轮新增：`Ctrl+K` 命令面板（`Teleport to body`，`z-[95]`，`.palette-panel` 光晕）。三组：8 个场景切换、快捷操作（打开示例库 / 手气不错 / 聚焦提示词 / 切 Agent 或自由创作 / 新建项目 / 刷新全部 / 充值流水 / admin 进后台）、11 个模型切换；↑↓ Enter Esc，实时过滤；事件 `scene/model/library/random/focus-prompt/refresh/new-project` |
| `Lightbox.vue` | 第 6 轮新增：全屏大图/视频预览（`z-[100]`，`bg-black/90 backdrop-blur-sm`）。props `open/items/index`，emits `update:open/update:index/useRef`；← → 切换、空格/点击缩放 1.6×、Esc 关闭、底部提示词 + 放大/用作参考/下载/复制链接/原图 + 缩略图胶片条；图片加载失败显示「原文件打不开」 |
| `PointsPanel.vue` | 积分弹窗：余额、流水（含「后台调整」）、充值套餐 |
| `TopBar.vue` | 品牌（`.logo-orbit` 光环 + `text-grad`）、项目切换、环境芯片（MySQL lg / Redis xl / FFmpeg 2xl）、实时通道、`命令面板 Ctrl K` 按钮（md 起显示图标+K，2xl 才显示文字）、刷新、积分胶囊（余额数字滚动 + `.flash-ok` 闪框）、头像菜单（admin 才显示「管理后台」） |
| `ToastHost.vue` | 全局 toast：左侧色条 + 图标底 + 底部 `.toast-bar` 4.2s 进度条，`pointer-events-none` 容器；进入动画只用 `translate/scale`（不依赖 opacity） |
| `WelcomeBanner.vue` | 第 7 轮新增：每日欢迎横幅（登录后中栏顶部、公告条下方）。按 `localStorage['ai-studio-welcome:<username>']` 记当天已看、`今天不再显示` 关闭；时段问候（早/午/晚）+ 一句场景化建议 + 三个快捷 CTA（手气不错 / 来点灵感 / 逛示例库），顶部 `.brand-grad-x` 流光 + `.hero-spark` 光点 |
| `Achievements.vue` | 第 7 轮新增：成就墙弹层（`ui.achievementsOpen` 控制，`Teleport to body`、`z-[85]`）。头像 + 昵称 + 称号徽章（`me.rank`）+ 4 张统计卡（累计生成 / 探索场景 / 收藏示例 / 已解锁成就）+ 8 个成就网格（已解锁彩色发光、未解锁灰显 + 进度条 `n/target`）；Esc 关闭 |

**全局快捷键与实时提醒（第 6 轮）**
- `Ctrl/Cmd + K`：切命令面板（`Workbench.onGlobalKey`，顶栏按钮同样调 `ui.togglePalette()`）。
- `/`：非输入态下聚焦提示词框（`composer.focus()`）；示例库打开时 `Esc` 关闭、灯箱打开时 `Esc` 关闭/`←→` 切换/空格缩放。
- 完成提醒：`Workbench` 里 `watch` `store.jobs` 的 `id:status` 串（`prevStatus` Map 比对），`queued/running/canceling → succeeded` 弹 `ui.ok('图片/视频/文档已生成', …)`，`→ failed` 弹 `ui.err('生成失败', error_msg)`，`canceling → canceled` 弹 `ui.info('已取消生成')`；首次加载不会误弹。
- 灯箱数据：`onJobPreview(job)` 收集当前项目所有成功且非文档的任务结果（按 store.jobs 顺序）并定位到被点的那条；`onAssetPreview(asset)` 收集资产库里非文档素材。`useRef` 由父组件 `onUseRef` 统一 toast（灯箱内不再重复提示）。

**状态**
- `stores/auth.ts`：登录态、令牌持久化、`/auth/me`。
- `stores/workbench.ts`：models / projects / jobs / assets / 筛选 / `applyPreset`（按 `kind` + `provider_ready` 选模型）/ `applySSE`；第 8 轮把 `activeSceneId` 提升到 store（`setScene(id)`）供首页与工作台共享，并新增 `pendingEntry`（首页跳转意图，`{ mode?: 'free'|'agent'; sceneId?: string; taskFilter?: TaskType|'all'; applyTemplate?: boolean; exampleId?: string }`，`Workbench.bootstrap()` 后消费一次并清空，支持套场景第一模板 / 指定示例）。
- `stores/sse.ts`：`EventSource` 连接、断线重连、按 `currentProjectId` 重连。
- `stores/ui.ts`：`view`（home/workbench/admin/agent/gallery，默认 home）+ `goHome()/goAgent()/goGallery()`、`paletteOpen` + `openPalette/closePalette/togglePalette`、`achievementsOpen` + `openAchievements/closeAchievements`、站点配置 `site/siteName/announcement/registerEnabled/signupBonus`、`openPoints()`、toast（`Toast` 类型已导出）。
- `stores/workflow.ts`（第 10 轮新增）：工作流 CRUD + 撤销/重做 + 自动布局 + Agent 规划 + 执行（见「Agent Studio / Creative Gallery」小节）。
- `stores/me.ts`（第 7 轮新增）：本地创作统计 + 成就。`localStorage['ai-studio-me:<username>']`（`{generations, scenes[], inspires}`）+ `localStorage['ai-studio-ach:<username>']`（已解锁成就 id 数组）；`ACHIEVEMENTS` 8 个（生成 1/10/25、场景 3/6、收藏 1/5、灵感 1）；`load()` 静默补解锁达标项、`recordGeneration/recordScene/recordInspire/recordFav` 埋点后 `check()` 弹「解锁成就」toast；收藏数实时读 `localStorage['ai-studio-fav-examples']`；`rank` computed 按解锁数给称号（新晋 / 入门 / 进阶 / 传奇创作者）。
- `stores/admin.ts`：后台五个子页的数据与操作。
- `types/index.ts`：`LightboxItem { id; url; type: 'image'|'video'; title?; prompt?; poster? }`。

**样式工具类（`src/style.css`，第 6 轮补齐）**
- `.aurora`（极光 + 26px 点阵 + 顶部渐变细线）、`.orb` 光球、`.bg-noise`、`.text-grad` / `.text-grad-warm`（流动渐变文字）、`.glow-brand`、`.shine`（hover 扫光）、`.logo-orbit`（logo 旋转光环）、`.hero-beam` / `.hero-spark`（主视觉光效）、`.kbd`（键帽）、`.scrollbar-none`、`.palette-panel`、`.composer-glow` / `.composer-drop`、`.toast-bar`、`.flash-ok`、`.topbar-beam`（顶栏底部流动光带）、`.welcome-card`（欢迎横幅 hover 点亮描边）、`.ach-unlocked`（已解锁成就发光）、`.cta-card`（空态快捷卡 hover 抬升）；末尾 `@media (prefers-reduced-motion: reduce)` 统一关掉上述循环动画。

**示例库与标签（第 5 轮）**
- 数据侧：`scenarios.ts` 的 `ScenarioTemplate` 增 `tags: string[]` + `thumb?: string`；`EXAMPLES` 把 25 条模板摊平成 25 个示例（id 形如 `ecom-1`），`buildTagGroups()` 从真实数据里取四组标签的值（场景 / 类型 / 风格 / 比例），保证不会出现空结果标签。
- 交互：`Workbench.vue` 持有 `libraryOpen` + `libraryScene`，`openLibrary(id)`（`''` = 看全部）；`ScenarioGallery` 点卡片发 `open(id)`、点「全部示例」发 `open('')`、`ScenarioHero` 点「查看 N 个模板」也走同一个 `openLibrary(id)`。
- 筛选语义：**组间且、组内或**；场景与类型单选（再点取消），风格与比例可多选叠加；另有标题 / 标签关键词搜索。
- 预览图：图像 / 视频模板用真实图 `public/thumbs/<场景id>-<序号>.jpg`（640×480，17 张约 0.76MB），文档模板用 HTML 小样卡（标题 + MD 徽标 + 灰条），避免 AI 生成中文乱码。

**场景与大图的同步机制（第 4 轮）**
- 场景状态只有一份：`Workbench.vue` 的 `activeSceneId`，`ScenarioHero` / 胶片条 / `ScenarioGallery` 共用。
- 点胶片条 → `activeSceneId` 变；点场景库卡片 → 同步变并打开该场景示例库；鼠标划过场景库 → `previewSceneId` 先预览，移开回落；点大图「套用」= 套用该场景第一条模板（同一个 `onApplyScenario`，模型/比例/风格/提示词一起切）；点「查看 N 个模板」→ `openLibrary(id)`。
- 主图 `public/heroes/<sceneId>.jpg`（1600×900，8 张，约 1.3MB 合计），文案在 `src/data/heroes.ts`（`slogan / sub / steps`）。换图直接覆盖同名文件；加新场景要在 `scenarios.ts` + `heroes.ts` 各加一条（没配图会回落场景名）。

**首页组件与跳转映射（第 8 轮）**
- `components/home/HomeHero.vue`：电影级 Hero（英文主标题 `Create Without Limits.` + 副标题 `Your imagination, powered by AI.` + 中文辅助 + 「开始创作 / 探索模板」+ `AI Image/Video/Agent/Document` 四标签 + 16:9 场景大图 + 8 场景横向胶片条）；选中场景金紫细描边 + 柔和发光，`activeSceneId` 走 store。
- `components/home/HomeStats.vue`：真实统计（作品总数 / 图 / 视频 / 文档 / 积分余额）+ 最近使用（3 条）；数据全部来自 `api.jobs({limit:60})`，无伪造。
- `components/home/StudioEntries.vue`：四个视觉独立的创作入口（Image/Video/Document/Agent Studio），各自用不同 hero 图与配色。
- `components/home/TemplateCarousel.vue`：精选模板横向滚动（`id="templates"` 锚点），分类（全部/图像/视频/文档）+ 收藏（`ai-studio-fav-examples`）+ 一键套用 + 查看更多。
- `components/home/RecentWorks.vue`：最近创作画廊（图/视频/文档 + 灯箱预览 + 空态）。
- 跳转映射（首页 → 工作台，写进 `pendingEntry`）：Image→`{sceneId:'ecom', taskFilter:'image', applyTemplate:true}`；Video→`{sceneId:'comic', taskFilter:'video'}`；Document→`{sceneId:'writing', taskFilter:'doc'}`；Agent→`{mode:'agent'}`；Hero「套用场景」→`{sceneId, applyTemplate:true}`；模板卡「一键套用」→`{sceneId:item.scenarioId, exampleId:item.id}`；「开始创作」→`pendingEntry=null`；「探索模板」→ 页面内 `scrollToTemplates()` 锚点滚动（不跨视图）。

**视觉规范**：深色（`#05060A` 底）、`brand #7C5CFF → aqua #22D3EE` 渐变、圆角 12–16px、卡片渐变描边、按钮流光（`gradient-x` 流动）、极光 + 点阵漂移、主视觉扫光 + 光点、生成中扫描线、文档纸面质感、命令面板 / 灯箱光晕。详见 `AGENTS.md` 第 6 节。

---

## 10. 内容资产

**8 个场景 / 25 条模板**（`frontend/src/data/scenarios.ts`）

| 场景 | 类型 | 模板 |
| --- | --- | --- |
| 🛍️ 电商 | 图 | 白底主图、场景种草图、卖点拆解图、详情页文案(文档) |
| 🐾 萌宠 | 图 | 治愈写真、拟人变装、宠物短片(视频) |
| 📈 财经 | 图 | 行情封面、数据插画、收盘简报(文档) |
| 🎧 音乐 | 图 | 专辑封面、MV 情绪镜头(视频)、音乐企划案(文档) |
| 🎬 漫剧 | 视频 | 角色三视图(图)、分镜镜头(视频)、本集剧本(文档) |
| 🧑‍🎨 人像 | 图 | 氛围写真、职业形象照、国风人像 |
| 🏮 国潮 | 图 | 节气海报、品牌国潮主视觉 |
| 📝 文案 | 文档 | 周报、口播脚本、合同要点、课程大纲 |

**模型与积分价（`cost_per_unit` × 100，图像按 n 倍）**

| id | 展示名 | 类型 | 积分/次 |
| --- | --- | --- | --- |
| seedream-4 | Seedream 4.0 | 图 | 20 |
| gpt-image-1 | GPT-Image-1 | 图 | 35 |
| flux-1.1-pro | FLUX 1.1 Pro | 图 | 28 |
| kling-image-v2 | 可灵图像 v2 | 图 | 25 |
| seedance-1-pro | Seedance 1.0 Pro | 视频 | 350 |
| kling-video-v2 | 可灵视频 v2 Master | 视频 | 400 |
| llm-doc | 文档生成 · LLM | 文档 | 2 |
| comfy-local-sd | 本地 ComfyUI · SD1.5 | 图 | 0 |
| mock-image / mock-video / mock-doc | 本地模拟三件套 | 图/视频/文档 | 5 / 15 / 3 |

---

## 11. 账号与现状

| 用户名 | 密码 | 角色 | 积分 | 备注 |
| --- | --- | --- | --- | --- |
| `demo` | `demo123456` | admin | 2212 | 演示主账号，ID 固定 `local-user`，承接最早的项目与任务（第 6 轮 2295→2290、第 7 轮 2290→2285、第 9 轮验收图像 -5 + 视频 -15：2285→2265、第 10 轮验收 Agent 工作流两次真实运行 -5 -23：2265→2237、第 11 轮验收 4 次真实生成 -5-5-15-15 且失败/取消幂等退回：2237→2212） |
| `visual` | （第 2 轮建的验收号） | user | 295 | 界面验收留存的资产 |
| `tester281` | — | user | 300 | 第 3 轮后台测试号（调过积分后已还原） |

---

## 12. 迭代历史（12 轮，已全部完成并验收）

1. **第 1 轮 · 工作台本体**：Go 后端（11 个模型、适配器、Redis 队列、ffmpeg、SSE）+ Vue3 深色三栏工作台 + 图像/视频/文档三类任务 + 8 场景 24 模板 + Agent 分镜 + 积分扣费 + 资产库；Windows 本地装好 Go/Node/MySQL/Redis/ffmpeg，写了启动脚本与 README/AGENTS。
2. **第 2 轮 · 注册登录 + 积分体系**：`ai_users`、bcrypt、HMAC 令牌、邀请赠送、积分流水、充值套餐、`PointsPanel`、`AuthView`。
3. **第 3 轮 · 管理后台**：`/api/admin/*` 10 个接口 + `AdminView` 五个子页（概览 / 用户 / 流水 / 模型定价 / 系统配置）；`ai_settings` 成为配置唯一来源；`requireAuth` 改查库装载用户并拦停用；后台五项安全兜底逐条回归。
4. **第 4 轮 · 顶部场景大图**：`ScenarioHero`（大图 + 标题 + 三步流程 + 双按钮 + 胶片条）、8 张 1600×900 主视觉、`heroes.ts` 文案、与场景库双向同步 + 悬停预览。
5. **第 5 轮 · 示例库（标签 + 预览图）**：`ScenarioTemplate` 加 `tags`/`thumb`、`EXAMPLES` 摊平成 25 个示例、`buildTagGroups()` 四组标签、`ExampleLibrary.vue` 弹层（组间且 / 组内或、场景与类型单选、风格与比例多选、关键词搜索）、17 张 640×480 预览图入 `public/thumbs/`、8 条文档模板用 HTML 小样卡；同时把「模板数 24」这个旧数改成 25（4+3+3+3+3+3+2+4）。
6. **第 6 轮 · 界面与交互大升级（纯前端，后端零改动）**：
   - 视觉底座：`tailwind.config.js` 加 7 组动画 keyframes（float / floatSlow / spinSlow / gradientX / pulseSoft / toastBar / beam）+ `glow-aqua` / `glow-warn` 阴影 + `brand-grad-x` / `warn-grad` 渐变；`style.css` 重写，新增 `.orb/.bg-noise/.text-grad/.text-grad-warm/.glow-brand/.shine/.logo-orbit/.hero-beam/.hero-spark/.kbd/.scrollbar-none/.palette-panel/.composer-glow/.composer-drop/.toast-bar/.flash-ok`，`.aurora` 加 26px 点阵与顶部渐变线，`.btn-primary` 流光流动，末尾 `prefers-reduced-motion` 降级。
   - 指挥台：新增 `CommandPalette.vue`（`Ctrl+K`：场景切换 / 快捷操作 / 模型切换三组，↑↓ Enter Esc，实时过滤）；新增 `Lightbox.vue`（任务结果与资产库共用的大图/视频灯箱：←→ 切换、空格缩放、Esc、用作参考、下载、复制链接、胶片条）。
   - 画布增强：`Workbench.vue` 加关键词搜索（提示词/模型/类型）、最新/最早排序、生成中/排队/条数统计、回到顶部（>320px 出现）、任务完成/失败/取消实时 toast 提醒、全局快捷键（`Ctrl+K`、`/`）、挂载命令面板与灯箱。
   - 提示词区：`PromptComposer.vue` 加「灵感」（随机场景化提示词，图像/视频/文档三套）、「润色」（本地规则补画质/结构词 + 前置风格）、「历史」（localStorage 最多 10 条，可清空）、字数 `n/1000`、聚焦/拖拽光晕、整块可拖入参考图。
   - 示例库：`ExampleLibrary.vue` 加收藏（localStorage + 星标 + 「只看收藏」）、「手气不错」随机套用、Esc 关闭。
   - 其他：`JobCard`/`AssetPanel` 点图预览 + 资产搜索；`ScenarioHero` 扫光与光点；`TopBar` 命令面板按钮 + logo 光环 + 积分数字滚动 + `.flash-ok`；`ToastHost` 重做（左侧色条 / 图标底 / 4.2s 进度条）；`AuthView` 重做左侧（场景马赛克 + 数字统计 + 渐变标题）并修正「24 条模板 → 25」；顺带修复 `ScenarioHero` 的 `via-ink-950/72`、`Lightbox` 的 `bg-black/92` 这类不生成的非 5 倍数透明度。
7. **第 7 轮 · 留存闭环与沉浸感（纯前端 + localStorage，后端零改动）**：
   - 成就系统：`stores/me.ts` 本地统计（`generations / scenes / inspires`）+ 8 个成就（`ACHIEVEMENTS`：生成 1/10/25、场景 3/6、收藏 1/5、灵感 1）；`Achievements.vue` 成就墙弹层（头像菜单 / 命令面板「我的创作与成就」两个入口，`ui.openAchievements()`）；解锁实时 toast，`load()` 静默补解锁达标项（收藏数实时读 `ai-studio-fav-examples`）。
   - 每日欢迎：`WelcomeBanner.vue`（中栏顶部、公告条下方），按账号 + 日期记「当天已看」，时段问候 + 场景化建议 + 三个快捷 CTA（手气不错 / 来点灵感 / 逛示例库）。
   - 埋点：`Workbench` 提交成功 `recordGeneration`（含分镜每镜头）、切场景（hero/场景库/命令面板统一走 `onSelectScene`）`recordScene`、`onPaletteRandom` `recordInspire`；`PromptComposer.inspire()` `recordInspire`；`ExampleLibrary.toggleFav` 收藏后 `recordFav`。
   - 空态引导：画布空态重做为「光晕图标 + 标题 + 说明 + 3 个 CTA 快捷卡（手气不错 / 逛示例库 / 来点灵感[自由创作]或切自由创作[分镜]）+ 键位提示」。
   - 视觉：顶栏底部 `.topbar-beam` 流动光带、`.welcome-card` hover 点亮、`.ach-unlocked` 发光、`.cta-card` 悬浮抬升；命令面板加「我的创作与成就」命令。
8. **第 8 轮 · 创作首页视觉升级（纯前端，后端零改动，不引入 vue-router）**：
   - 状态层：`ui.view` 扩为四视图（默认 `home`）+ `goHome()`；`stores/workbench.ts` 把 `activeSceneId` 提升为共享状态（`setScene`）+ 新增 `pendingEntry` 跳转意图；`App.vue` 登录后默认首页；`TopBar` 品牌区与 Home 图标返回首页。
   - 首页 `HomeView.vue` + 5 个子组件：电影级 `HomeHero`（英文主标题 `Create Without Limits.` + 16:9 大图 + 8 场景胶片条，选中金紫描边发光）、`HomeStats`（真实统计 + 最近使用，数据来自 `api.jobs({limit:60})`）、`StudioEntries`（四创作入口，各具独立配色）、`TemplateCarousel`（精选模板横滚 + 收藏 + 一键套用）、`RecentWorks`（最近创作画廊 + 灯箱 + 空态）。
   - 交互：场景切换 / 四入口跳转 / Hero 套用 / 模板一键套用全部映射到 `pendingEntry`，`Workbench.bootstrap()` 后消费一次并清空，保持 `activeSceneId` 与现有业务逻辑一致；「探索模板」走页面内锚点滚动。
   - 修复：`HomeView` 根容器 `w-screen`（100vw 含滚动条）在有垂直滚动条时造成 8px 横向溢出 → 改 `w-full`。
9. **第 9 轮 · 图片/视频创作工作台专业级升级（纯前端，后端零改动，任务状态机不动）**：
   - 统一工作台：左栏折叠（`PanelLeftClose`/工具条「展开模型」）、右栏折叠（`PanelRightClose`/「展开资产」）、全屏（`requestFullscreen` + `fullscreenchange` 同步，失败 catch 提示）、生成历史抽屉（右滑出倒序列表，状态点/类型/模型/提示词/时间，点成功项可预览）。桌面 md/xl 断点折叠，窄屏沿用 `drawer`。
   - 提示词编辑器：`示例`（按图像/视频/文档三套示例句库下拉，点击填入）、`清空`（一键清空提示词/负向词/风格）。
   - 任务卡：任务 ID（短 8 位 `#xxxxxxxx` + 点击复制完整 id）、复制提示词、收藏（`localStorage['ai-studio-fav-jobs']`，工具条星标「只看收藏」筛选 + 计数）。
   - 分镜编辑器：画面预览占位（序号 + 比例）、时长 `spinbutton`（1–30s）、上移/下移（首尾禁用）、删除（至少保留 1 个）、`添加镜头`；增删排序后 `renumber()` 重排 `index`，提交仍逐镜头各建一个 job（`parent_job_id` 关联），不整体提交。
   - 硬约束落实：进度继续用后端真实 `job.progress`（mock 5%→100% 递增，不伪造）；`seed`（非 comfy）、镜头运动 `motion`、`生成变体` 因后端不支持不做死参数；任务 ID/排队/取消/重试/失败状态全部沿用现有 `store.jobs` 与 SSE，不破坏 `queued→running→succeeded|failed|blocked` 状态机。
   - 验收：图像（mock 扣 5）、视频（mock 扣 15、真实进度 55%→完成、播放器）、模型切换、参数按 capabilities 动态渲染、收藏/历史/分镜增删排序/桌面折叠全部实测通过；`npm run typecheck` + `npm run build` 通过。
10. **第 10 轮 · Agent Studio 可视化工作流 + Creative Gallery 资产中心（纯前端 + localStorage，后端零改动，任务状态机不动）**：
   - 技术选型：Vue Flow（`@vue-flow/core@1.48.1` 等 4 个依赖，与 Vue 3.5.48 兼容，经 npmmirror 安装）；类型上直接 `GraphNode<WorkflowNodeData>` 触发 TS2589 递归深度过深 → 用自定义 `WFNode` interface + `as unknown as GraphNode[]` cast 衔接；VueFlow 用 controlled 模式（`:nodes` + `:apply-default="false"`）避免 v-model 双重应用。
   - Agent Studio：`types/workflow.ts` 定义 9 种节点 + `NODE_CAPABILITIES` 能力边界 + 5 态；`stores/workflow.ts` 实现 CRUD/撤销重做（快照栈 50）/BFS 自动布局/Agent 规划/拓扑执行；`WorkflowNode`/`InspectorPanel`/`RunPanel` 三组件；画布支持拖拽/连线/缩放/平移/多选/删除/复制/撤销重做/自动布局/保存，MiniMap + Controls + 空态引导。
   - 执行诚实性：start/input/prompt/output 逻辑节点直接 success；llm/agent 标 failed + note「不假装执行成功」；image/video/doc 真实调 `POST /api/jobs` + SSE 轮询真实状态，成功回填 result_url；不伪造进度（无百分比就显示阶段状态）。
   - Agent 规划：正则识别「宣传素材」→ 图像+视频+文档三生成节点（复现「需求理解→图片→视频→文案→输出」完整链条）。
   - Creative Gallery：Masonry 瀑布流画廊（图/视频/文档）+ 搜索筛选（关键词/类型/模型/收藏）+ 作品卡片（hover 信息层/时长/收藏/状态角标）+ 详情抽屉（提示词/模型/参数/关联资产/下载/复制/再次创作/删除关联资产）+ AssetManager（上传/分类 tag/搜索/批量选择/批量删除）；收藏复用 `ai-studio-fav-jobs`；数据来自 `api.jobs({limit:200})` + `api.assets()` 真实接口，保留用户数据隔离。
   - 后端边界诚实处理：无 workflow 接口、无 `DELETE /api/jobs/:id`（仅 cancel/retry）、assets 仅单值 tag 无 patch/批量 → 「删除」改为删除关联资产、改分类提示不支持。
   - 本轮修复的关键 bug：Agent 规划正则未识别视频/文案（「宣传素材」只出图像）；`autoLayout` 内部重复 `pushUndo` 导致撤销无效（改 `autoLayout(recordUndo=false)` 供规划内部调用）；`makeNode` 内部重新 `uid()` 导致 edge source/target 与 node id 不匹配、连线根本不渲染（`makeNode` 增加显式 `id` 参数）；AssetManager 中文标签与后端英文 tag 错位（`ref`→参考、`output`→输出映射）。
   - 验收：Agent 规划 3 生成节点、撤销/重做回退到空态、保存 7 节点、运行 3 节点真实提交（3 个真实 job id + 真实 URL + 积分 -23：2265→2237）、节点状态流转（待执行→运行中→成功）、属性面板三态能力标注、执行结果回填视频播放器、Gallery 画廊/筛选/详情/资产 tab、桌面端 xl 三栏布局（右栏 280px）全部实测通过；`npm run typecheck` + `npm run build` 通过（dist 647.36 kB）。
11. **第 11 轮 · 最终 UI/UX 质量验收与视觉打磨（本轮，纯前端性能修复，后端零改动，任务状态机不动）**：
    - 范围：16 个页面/区域逐个验收（登录/注册/首页/图片·视频·文档生成/Agent 工作流/作品画廊/我的项目/资产管理/生成历史/模板中心/模型中心/积分中心/个人设置/管理后台），覆盖视觉（字体/间距/圆角/阴影/色彩/图片比例/卡片高度/响应式）、交互（导航/弹窗/下拉/Tab/搜索筛选排序/上传下载收藏删除/取消重试/表单验证）、异常状态（Loading/Skeleton/Empty/Error/Success/Disabled + Queued/Processing/Failed/Cancelled/Retrying/Blocked）、性能、响应式六档视口（1920/1440/1366/1024/768×1024/390×844）。
    - 实测结论：16 页全部渲染正常、六档视口全部无横向溢出（`scrollWidth > clientWidth` 全 false）、15 张画廊图 + 17 张工作台图零 broken、核心链路真实跑通（图像 mock 扣 5、视频 mock 扣 15、Seedream 未配 Key 失败并退回、视频取消退回、重试新建 job 再失败）、积分 2237→2212 幂等正确。
    - 本轮修复 2 项性能问题：① `AssetManager.vue` 网格缩略视频无 `preload` 会立即拉全量视频源 → 加 `preload="metadata"` + `:poster="a.thumb_url"`；② `App.vue` 6 个视图同步 import、Vue Flow（~254 kB）打进首屏 → `AdminView`/`AgentStudio`/`Gallery` 改 `defineAsyncComponent` 按需加载，首屏主包 647 kB → 313 kB，Agent Studio 独立 chunk 254 kB、AdminView 59 kB、Gallery 24 kB。
    - 交付物：`docs/QA_REPORT_R11.md`（页面验收报告 / 视觉问题清单 / 修复记录 / 功能测试报告 / TS 检查 / 生产构建 / 未完成事项 7 份合一）；`npm run typecheck` + `npm run build` 通过（dist 主包 313.34 kB + 3 异步 chunk，共 1679 modules）。
    - 未完成事项：① 历史遗留乱码任务标题 `??????????:????????,???????`（后端无 `DELETE /api/jobs/:id` 单删，需 admin 清空或手动 SQL 清理）；② Playwright 自动化未引入（第 10/11 轮用内置浏览器 + omni_device_use 手工验收，如需可后续评估）；③ admin 数据概览顶栏显示的是当前用户积分而非全站统计（minor UX，可后续调整）。
12. **第 12 轮 · 前沿 AI 技术实验室：3D Model Studio（纯前端 + Three.js，后端零改动，任务状态机不动）**：
    - 技术选型：`three@0.188.0` + `@types/three@0.188.0`（经 npmmirror 安装）；WebGPU 渲染器经评估本轮不用（仍实验性，留作后续 Preview），用成熟稳定的 `WebGLRenderer`；环境贴图用 `RoomEnvironment` + `PMREMGenerator` 让金属/玻璃材质有真实反射；5 个产品模板用程序化几何体（零外部依赖，不依赖外部模型文件）。
    - 3D Model Studio：`views/ModelStudio.vue`（TopBar + 左模板栏 + 中画布 + 右控制面板）+ `components/modelstudio/ModelViewer.vue`（Three.js 核心查看器）+ `data/modelStudioDefs.ts`（5 产品模板 build 函数 + 12 材质色板 + 4 光照预设 + 4 环境预设）。功能全齐：上传 GLB/GLTF/OBJ（GLTFLoader/OBJLoader）、OrbitControls 旋转/缩放/平移、材质预览 + 颜色切换、光照切换（影棚/暖/冷/戏剧）、环境背景切换（深空黑/影棚灰/纯净白/紫蓝渐变）、模型信息（顶点/三角面/尺寸）、线框模式、网格辅助线、全屏（requestFullscreen 失败兜底）、重置视角；5 个产品展示模板（智能手机/跑车/运动鞋/三人沙发/现代塔楼，对应电子/汽车/鞋服/家居/建筑）。本阶段只做真实 3D 展示与交互，不做 AI 3D 生成。
    - 视图接入：`ui.view` 六视图 → 七视图（加 `'modelstudio'` + `goModelStudio()`）；`App.vue` 加 `ModelStudio` defineAsyncComponent（three.js 隔离成独立 chunk，首屏主包不变）；`TopBar` 导航加「3D Studio」按钮；首页 `StudioEntries` 加第 5 个「3D Model Studio」入口卡片（`enterStudio('modelstudio')` → `goModelStudio()`），网格改 `xl:grid-cols-5`，补齐窄屏（<768px 顶栏导航隐藏）的可达入口。
    - 代码分割：ModelStudio chunk 695.86 kB（gzip 177.64 kB，three.js 按需加载），首屏主包 314.88 kB 不变，共 1692 modules。
    - 验收：5 模板切换（建筑模板实测 168 顶点/84 三角面）、材质颜色（金色 #f59e0b）、光照（暖光）、环境（紫蓝渐变背景）、线框（开/关 chip 状态切换）、网格（开/关）、上传 .obj（36 顶点/12 三角面/1×1×1 尺寸，白色立方体渲染）、390×844 竖屏无横向溢出（左右栏自动收起、画布全宽）、WebGL 不支持时 error 状态（try/catch + statusText 兜底）全部实测通过；`npm run typecheck` + `npm run build` 通过。demo 积分不变（3D 展示纯前端，不调后端生成接口）。
13. **第 12 轮 · AI Canvas 无限画布（纯前端 + Konva，后端零改动，任务状态机不动）**：
    - 技术选型：否决原生 Canvas API（手写命中/变换工作量大）、SVG（大画布性能差）、Fabric.js（图层树/多选撤销需大量定制），选定 `konva@10.14.0`（Stage/Layer 天然契合图层管理、Transformer 内置多选/缩放/旋转、事件成熟、轻量）；用原生 konva 包 + Vue 3 手动集成（不用 vue-konva 避免版本滞后）。
    - 文件：`data/canvasDefs.ts`（CanvasItem 类型 + 6 工具枚举 select/pan/text/rect/mask/outpaint + 12 形状色板 + 文本色板 + 4 扩展方向）、`stores/canvas.ts`（items/selectedIds/tool/selection/zoom/aiConnected[固定 false]/prompt/outpaintDirection/maskVisible/undoStack/redoStack；pushUndo/undo/redo/setTool/setSelected/addItem/removeItems/patchItem/reorder/toggleVisible/toggleLock/setSelection/clearAll/makeText/makeImage/makeRect）、`components/canvas/CanvasStage.vue`（Konva Stage 挂载 + 网格点阵背景 + wheel 以鼠标为中心缩放 + 空格平移 + 5 工具 + Transformer 多选 + 拖拽/变换回写 store + 双击文本 emit edit-text + Ctrl+Z/Y 撤销重做 + Delete 删除 + 拖入图片 + ResizeObserver/window resize 自适应 + defineExpose 暴露 addImageToCanvas/zoomBy/resetView/exportPNG/onDrop）、`components/canvas/LayerPanel.vue`（图层倒序列表 + 选中/隐藏/锁定/删除/上移下移置顶置底）、`views/CanvasView.vue`（TopBar + 左工具栏 + 中画布 + 右面板[图层 + AI 编辑]）。
    - 功能全齐：无限画布（缩放/平移）、图片拖入与上传、文本添加（双击编辑）、图层管理/排序、选中移动、多选（Shift）、删除、撤销/重做、图片裁剪（Transformer 缩放旋转实现）、参考图管理（上传/列表/点击加入画布）、提示词编辑、导出 PNG；高级功能前端交互：局部选区（mask 工具 → 右侧 Inpainting 面板显示选区坐标尺寸 + AI 填充按钮）、Outpainting（4 方向 + AI 扩图按钮）、AI 编辑按钮明确标「未接入」（后端无图像编辑接口，不伪装成功）。
    - 视图接入：`ui.view` 七视图 → 八视图（加 `'canvas'` + `goCanvas()`）；`App.vue` 加 `CanvasView` defineAsyncComponent；`TopBar` 导航加「AI Canvas」按钮；首页 `StudioEntries` 加第 6 个「AI Canvas」入口卡片（`enterStudio('canvas')` → `goCanvas()`），网格改 `xl:grid-cols-6`。
    - 代码分割：CanvasView chunk 222.08 kB（gzip 70.12 kB，konva 按需加载），首屏主包 316.44 kB 不变。
    - 验收：文本放置（图层 0→1）、矩形拖拽（1→2）、选区 + Inpainting 面板出现（AI 填充按钮 + 选区坐标）、撤销（2→1）/重做（1→2）、图层删除（2→1）、图片上传（1→2，图片置顶）、图层上移排序（[图片,文本]→[文本,图片]）、导出 PNG 点击无报错、AI 未接入态（未接入 tag + AI 填充/AI 扩图按钮明确标注）、Outpainting 4 方向、参考图上传 UI、390×844 窄屏无横向溢出（bodyW=390=vw）全部实测通过；`npm run typecheck` + `npm run build` 通过。demo 积分不变（画布纯前端，不扣分）。
14. **第 12 轮 · Astra Intelligence Studio（纯前端 + marked/highlight.js，后端零改动，任务状态机不动）**：
    - 定位：GPT-6.3 Astra（模型 ID `gpt-6.3-astra`）专属体验页，参考官方文档 `developers.openai.com/api/docs/models/gpt-6.3-astra`。**Astra 是推理 + 多模态理解模型，明确不当作图片/视频生成模型**（页面标注「理解与分析模型，不生成图片 / 视频」）。
    - 技术：`marked`（Markdown → HTML）+ `highlight.js`（代码高亮，core + js/ts/python/go/bash/json 六语言按需注册），AstraView 独立 chunk。
    - 文件：`data/astraDefs.ts`（7 能力分类 Reasoning/Visual Intelligence/Audio Understanding/Video Understanding/Coding/Research/Agentic Workflow + 模型参数 + buildDemoResponse 静态演示）、`stores/astra.ts`（会话历史 localStorage['ai-studio-astra-chats'] + 消息 + connected=false 固定）、`components/astra/MarkdownView.vue`（marked + hljs 渲染）、`views/AstraView.vue`（左栏会话历史/使用情况 + 中栏模型介绍/Playground + 右栏能力/参数/接入状态）。
    - Playground：文本输入 + 图片/音频/视频多模态上传（FileReader dataURL 预览）+ 发送；**未接入态发送返回静态 Demo 响应（buildDemoResponse 明确标注「交互演示，非真实模型响应」），展示 Markdown 标题/表格/代码高亮**；接入后走统一后端 Provider（不暴露 Key、流式响应、上传限制）。
    - 视图接入：`ui.view` 八视图 → 九视图（加 `'astra'` + `goAstra()`）；`App.vue` 加 AstraView 异步组件；TopBar 加「Astra」按钮；首页 StudioEntries 加第 7 个「Astra Intelligence」入口卡片。
    - 代码分割：AstraView chunk 128.21 kB（gzip 42.84 kB，marked + highlight.js），首屏主包不变。
    - 验收：页面结构（标题/未接入/模型 ID/7 能力/参数/输入/发送）、发送 → Demo 响应（交互演示标注 + 用户消息 + Markdown 标题 + 2 个代码块均 hljs 高亮 + 表格）、图片附件上传（dataURL 缩略图预览）、会话新建（空态 + 能力网格 + 使用情况统计）、390×844 无横向溢出全部实测通过；`npm run typecheck` + `npm run build` 通过。
15. **第 12 轮 · Multimodal Intelligence Lab（纯前端 + 原生 media/Canvas，后端零改动，任务状态机不动）**：
    - 定位：多模态体验中心，功能覆盖图片理解、视频理解、音频理解、视频字幕、镜头/场景识别、视频摘要、音频波形、语音转录展示、视频时间轴。**先实现播放器/上传/时间轴/字幕编辑和前端交互，真实多模态分析必须走已配置模型 API（当前未接入）**。
    - 技术：原生 `<video>/<audio>` + Canvas 自写音频波形（Web Audio API decodeAudioData 降采样 240 峰值）+ 自写时间轴，零新依赖（MultimodalView chunk 仅 14.17 kB）。
    - 文件：`data/multimodalDefs.ts`（演示字幕 + 图片/视频/音频三套 DemoAnalysis 均标「演示/未接入」）、`stores/multimodal.ts`（文件列表 + 字幕 + 分析结果 + connected=false）、`components/multimodal/AudioWaveform.vue`（真实解码绘制波形，失败回退模拟波形）、`components/multimodal/MediaTimeline.vue`（时间刻度 + 字幕色块轨道 + 播放头 + 字幕列表可编辑/增删）、`views/MultimodalView.vue`（左上传+文件列表 / 中播放器+底部时间轴 / 右 AI 分析结果）。
    - 视图接入：`ui.view` 九视图 → 十视图（加 `'multimodal'` + `goMultimodal()`）；`App.vue` 加 MultimodalView 异步组件；TopBar 加「Lab」按钮；首页 StudioEntries 加第 8 个「Multimodal Lab」入口卡片（网格改 `2xl:grid-cols-8`）。
    - 验收：图片上传（blob 预览 + 摘要/对象识别/场景演示分析）、视频上传（5 秒播放器 + 时间轴 + 3 条演示字幕 + 镜头识别/视频摘要）、字幕编辑（改文本即时生效）、音频上传（波形 canvas + 语音转录分析）、390×844 无横向溢出全部实测通过；`npm run typecheck` + `npm run build` 通过。demo 积分不变（纯前端，不扣分）。
16. **第 12 轮 · AI Director（纯前端 + 复用 /api/agent/plan，后端零改动，任务状态机不动）**：
    - 定位：升级现有 Agent 分镜为专业 AI 导演工作站。输入创意（如「制作一个30秒的高端汽车宣传片」）→ 展示创意分析 / 故事大纲 / 场景设计 / 镜头拆解 / 分镜画面 / 镜头运动 / 镜头时长 / 旁白 / 背景音乐建议 / 视频生成计划十项。
    - **诚实边界（核心）**：「镜头拆解 / 分镜画面 / 镜头时长」由后端 `/api/agent/plan` 真实生成（保留现有能力，规则版 shotLabel 返回 title/prompt/duration=5/ratio）；「创意分析 / 故事大纲 / 场景 / 角色 / 镜头运动 / 旁白 / 背景音乐 / 生成计划」后端暂未返回，由前端组织成**可编辑的演示编排**，UI 统一标「演示编排」黄色徽章，绝不伪装 AI 生成。
    - 技术：零新依赖（复用 lucide 图标 + Tailwind），DirectorView 独立 chunk。
    - 文件：`data/directorDefs.ts`（SceneItem/CharacterItem/DirectorShot/DirectorMeta 类型 + 11 个镜头运动参考 CAMERA_MOVEMENTS + PANEL_TONES 色板 + buildDirectorDemo 基于后端 shots 生成演示编排 + buildEmptyDemo）、`stores/director.ts`（brief/params/shots/meta/scenes/characters/loading/source + runPlan 调 api.plan 真实分镜 + loadDemo/clearAll + 镜头/元数据/场景/角色增删改排序，localStorage['ai-studio-director']）、`components/director/`（DirectorNotes 创意分析/大纲/音乐/生成计划四卡片、StoryboardGrid 故事板网格+选中镜头 Prompt Editor+Camera Movement 选择+旁白、ShotListPanel 镜头清单含时长/镜头运动/旁白/增删排序、TimelinePanel 按 duration 比例色块+刻度、ReferencePanel 场景管理+角色参考）、`views/DirectorView.vue`（TopBar + 创意输入/参数/示例 chips + 空态 + DirectorNotes 顶部 + 左场景角色/中故事板/右镜头清单时间轴三栏）。
    - 视图接入：`ui.view` 十视图 → 十一视图（加 `'director'` + `goDirector()`）；`App.vue` 加 DirectorView 异步组件；TopBar 加 Clapperboard 图标「Director」按钮；首页 StudioEntries 加第 9 个「AI Director」入口卡片（网格 `2xl:grid-cols-8` 改 `2xl:grid-cols-5`，因入口增至 9 个）。
    - 验收：页面结构（标题/创意输入/空态/示例/参数/演示编排标注）、真实 AI 分镜（点「体验汽车宣传片示例」→ 后端返回 4 镜头 title「建立场景/主体特写/动作推进/情绪转折」+ 模型名 + 时长 5s，S1-S4 卡片）、十项展示全部出现（真实 AI 分镜徽章 + 导演编排为演示徽章 + Storyboard/Shot List/Timeline/Scene Manager/Character Reference/镜头运动/创意分析/故事大纲/背景音乐/生成计划）、选中镜头编辑（S2 选中 + 镜头运动 static→orbit 生效）、旁白编辑即时生效、添加镜头（4→5）/删除镜头（5→4 重排）、场景添加（2→3）/角色添加（1→2）、390×844 无横向溢出全部实测通过；`npm run typecheck` + `npm run build` 通过（DirectorView chunk 28.17 kB / gzip 10.27 kB）。demo 积分不变（纯前端组织 + 复用现有 plan 接口，不扣分）。

17. **第 12 轮 · 3D World Studio（Gaussian Splatting 查看器，纯前端，后端零改动）**：
    - 定位：用户特别点名的 P0 功能（另外两个 P0「3D Model Studio」「AI Canvas」已完成），真实浏览器 3DGS 查看器。**只做真实 3DGS 展示与交互，不做 AI 3D 生成**。
    - 技术选型：需求原文要求「优先选成熟、维护活跃、许可证允许商业使用的方案，不要自行编写完整 Gaussian Splatting 渲染引擎」。选定 `@mkkellogg/gaussian-splats-3d@0.4.7`（MIT，Three.js 版 SuperSplat，作者即 PlayCanvas SuperSplat 作者，正是需求点名的方案）。three@0.188.0 复用 3D Model Studio 已装的依赖。
    - 文件：`types/gaussian-splats-3d.d.ts`（自写 `declare module`，库无 .d.ts）、`scripts/gen-demo-splat.mjs`（程序化生成演示 .splat 场景，Node 脚本）、`public/splats/demo.splat`（内置「环形星云」演示场景，30000 splats / 937.5 KB，**程序化生成非照片扫描，但每个 splat 含 3D 位置 + 3 轴缩放 + RGBA + 旋转四元数，是真实 Gaussian Splatting 数据**，绝非普通点云或静态图片冒充）、`data/gaussianDefs.ts`（GaussianScene 类型 + VIEW_PRESETS 4 视角预设 + QUALITY 3 档 + UPLOAD_MAX_BYTES 200MB + estimateSplatCount）、`stores/gaussian.ts`（场景列表 + 收藏 + 渲染设置 + 上传校验，localStorage['ai-studio-gaussian']）、`components/gaussian/GaussianViewer.vue`（Viewer 封装：加载/进度/错误/空态覆盖层 + 资源释放）、`views/GaussianStudio.vue`（TopBar + 左场景列表 + 中画布 + 右场景与渲染参数 + 底部操作提示）。
    - **关键实现点（踩坑已验）**：① `sharedMemoryForWorkers:false` + `gpuAcceleratedSort:false`（规避 SharedArrayBuffer COOP/COEP CORS，README 明确推荐两者同设 false）；② 退出视图/切换场景调 `viewer.dispose()`（async，释放 renderer/splatMesh/controls/sortWorker/resizeObserver，最完整资源释放入口）；③ 库 **无 `getSplatCount` 方法**（只有 `getSceneCount`），高斯点数改用「.splat 每点固定 32 字节 → size/32」估算；④ `addSplatScene` 的 `onProgress` 回调签名是 `(percentComplete 0-100, label, loaderStatus)`，不是 `(progress, loaded, total)`；⑤ `.splat` 生成脚本里 `buf.writeFloatLE` 必须带 offset（不带时全部从 offset 0 覆盖写）。
    - 功能：3DGS 场景列表（内置演示 + 用户上传 .ply/.splat/.ksplat，单文件 ≤200MB 仅本地预览不上传服务器）、加载进度条、实时渲染、鼠标旋转/缩放/平移、全屏、视角复位、场景切换、收藏、场景信息（格式/大小/高斯点数）、渲染设置（高斯点大小/渲染质量 3 档/自动旋转）、视角预设（斜 45°/正面/俯视/侧面）、错误处理、WebGL2 能力检测提示、移动端 WebGL2 兼容回退。
    - 视图接入：`ui.view` 十一视图 → 十二视图（加 `'gaussian'` + `goGaussian()`）；`App.vue` 加 GaussianStudio defineAsyncComponent（gaussian-splats-3d 隔离成独立 chunk）；TopBar 加 Orbit 图标「3D World」按钮；首页 StudioEntries 加第 10 个「3D World Studio」入口卡片（`enterStudio('gaussian')` → `goGaussian()`）。
    - 代码分割：GaussianStudio chunk 268.19 kB（gzip 73.06 kB，gaussian-splats-3d + 复用 three 按需加载），首屏主包不变。
    - 验收：场景加载（30,000 splats 正确显示 + progressiveLoad 分段请求 8 次 ok）、WebGL2 上下文创建成功（canvas 932×836 自适应）、自动旋转开关、视角预设切换（俯视高亮）、收藏切换、高斯点大小 slider（1.00×→2.00×）、390×844 无横向溢出、退出视图 canvas/rootElement 移除无报错；`npm run typecheck` + `npm run build` 通过。demo 积分不变（纯前端，不扣分）。

---

## 13. 踩过的坑（血泪清单，改代码前必看）

1. **`backdrop-filter` 会吃掉同屏内容**：后台 shell 的 header/aside 用 `backdrop-blur` 时，内容区大块卡片整片不绘制（DOM 正常、点击命中正常）。→ 要半透明就上实色 `bg-ink-900`；滚动容器内的卡片也别用。
2. **CSS 动画/过渡可能停在起始帧**（工具栏、后台标签页、自动化截图时）：`opacity:0` 的进场动画会让整块内容"消失"，`getComputedStyle` 也读到旧值。→ 关键可见性不要依赖透明度动画（`ScenarioHero` 的 `heroIn` 只做 `scale`）；截图验收时临时插 `*{transition:none!important;animation:none!important}` 看最终态。
3. **横向滚动容器里 `loading="lazy"` 不触发**，缩略图一直是空框。
4. **Tailwind 非标准透明度不生成**：`bg-brand/12`、`bg-ink-900/98` 无效，只用 `/10 /15 /20 /25 /30 /60 /70` 这类。
5. **`!flex` 这类 important 前缀在本工程不生效**，窄屏抽屉用 `.drawer-open{display:flex!important}`。
6. **`v-model="draftOf(m).x"`** 会在渲染期创建响应式对象导致抖动 → 用 `drafts` 草稿对象 + `watch` 初始化。
7. **顶栏有 `backdrop-blur`**，溢出的绝对定位子节点会被裁 → 下拉/弹层一律 `Teleport to body`。
8. **mysql CLI 必须用长参数**：`--user= --password= --port= --host=`，短参 `-u` 在本机解析异常。
9. **含中文的 `.ps1` 用 `powershell -File` 会按 ANSI 读成乱码** → 脚本写纯 ASCII，中文走 JSON `\uXXXX` + `[Text.Encoding]::UTF8.GetBytes()`。
10. **本机没有 winget**，GitHub 直连超时（装依赖用 `goproxy.cn` / 国内镜像）。
11. **`msedge --headless=new --screenshot` 会挂死**，不要用它截图。
12. **改后端必须重新 `go build` 并重启进程**（先 `Get-Process ai-studio-server | Stop-Process -Force`），否则 8080 还是旧二进制；`-RedirectStandardOutput` 指向不存在的 logs 目录会启动失败。
13. **`seed` 不能 `ON DUPLICATE KEY UPDATE`**，否则重启会覆盖后台改过的模型名/价格。
14. **无名字的 icon button** 在内置浏览器里有时点不到 → 改点遮罩坐标；开关类控件加 `role="switch" + aria-checked + aria-label` 才可被 AX 识别。
15. **Redis 有两个**：本机 Windows 服务 `Redis_Studio01` 占 6380（`C:\redis`），项目的在 6379（`tools\redis\8.12.2`）。看到 redis-server 进程活着但 `/api/health.redis.ok=false`，先确认 6379 有没有在监听，别误杀 6380 那个服务。
16. **`mysqldump` 默认要 `PROCESS` 权限**，应用账号没有 → 导出会报 "tablespaces" 错误，加 `--no-tablespaces` 即可；导出用 `--result-file=`，别用 PowerShell 的 `>`（会写成 UTF-16）。
17. **不要 `CREATE DATABASE` 验证快照**：应用账号只有 `aistudio.*` 权限，建临时库会失败；验证方式就是导入本库（脚本含 `DROP TABLE IF EXISTS`，幂等）。
18. **AI 生成中文一定会乱码**：给中文文案做「预览图」别用文生图，用 HTML/CSS 拼小样卡（`ExampleLibrary` 里文档模板就是这么做的）。
19. **HMR + `Teleport to body` 会留下旧弹层节点**：改完弹层组件后 DOM 里可能出现两套同名按钮，`getByRole` 会点到被遮住的那个；验收前先 `reload()`，并用 AX 索引点按钮而不是按名字 nth 猜。
20. **筛选芯片要用 AX 索引点**：卡片里的「视频 / 文档」文字也会被 `getByRole` 命中，导致 "obscured by another element"；`getState()` 里按「类型」那一行的索引点。
21. **Tailwind 透明度只支持 5 的倍数**：`/12 /72 /92 /98` 都不会生成 CSS（第 6 轮真的踩到：`Lightbox` 写 `bg-black/92` 导致全屏遮罩透明、`ScenarioHero` 写 `via-ink-950/72` 导致渐变中段失效）。→ 只用 `/5 /10 /15 … /95`；改完用 `Select-String` 在 `dist/assets/index-*.css` 里搜一下类名转义（如 `bg-black\/90`）确认生成。
22. **Vue `<TransitionGroup>` 的 `enter-from-class="opacity-0 …"` 在 rAF 被暂停的环境里会永远停在 opacity 0** → Toast 进入动画只写 `translate/scale`，不用 `opacity-0`；依赖 `requestAnimationFrame` 删类的逻辑（含 leave 阶段）在内置浏览器里可能一直不执行，表现为 toast 不自动消失——是自动化环境现象，真实可见标签页里 rAF 正常。
23. **内置浏览器里 `el.scrollTop = 700` 不触发 `scroll` 事件**（渲染帧被暂停），要验证滚动相关 UI（回到顶部按钮）就在 `evaluate` 里手动 `dispatchEvent(new Event('scroll'))`；同理 `getBoundingClientRect` 要在去掉进场动画后再量（`pop` 的 `scale(.97)` 会让坐标偏 ~15px，点坐标容易点空到遮罩上）。
24. **全局快捷键不要抢输入框**：`/` 聚焦提示词前要排除 `INPUT/TEXTAREA/SELECT/contentEditable`，且弹层（灯箱 / 示例库 / 命令面板）打开时不触发；监听器在 `onBeforeUnmount` 移除。
25. **`window.prompt` 会卡死内置浏览器的自动化**：点「新建项目」这类走 `window.prompt` 的按钮，原生对话框弹出后渲染进程挂起，`evaluate`/`click`/`getState`/`reload` 全部 `DEADLINE_EXCEEDED`，且 `getTab` 快照失败、`sendCdpCommand('Page.handleJavaScriptDialog')` 报 `Not attached to an active page`，几乎没有干净的恢复入口（`Tab.close()` 绑定失效、`Target.getTargets` 返回空）。→ 验收前先用 `evaluate` 覆盖 `window.prompt = () => '名称'` 再点（覆盖后不弹原生框）；更稳妥是直接 `evaluate` 里 `fetch` 调 API 完成「新建项目」这类动作，绕开 prompt；若已卡死，只能新开 tab 继续、让用户手动点掉旧 tab 的对话框。本项目「新建项目」建议后续换成页面内弹层，别用 `prompt`。
26. **`start-all.ps1` 在 PowerShell 5.1 下 Redis 启动会报错**：`Start-Process ... -ArgumentList '--port','6379','--save',''` 里的空字符串 `''` 触发 `Cannot validate argument on parameter 'ArgumentList'`，整脚本一键跑不起来。→ 手动分步启动：Redis 去掉 `--save ''`（`Start-Process redis-server.exe -ArgumentList '--port','6379' ...`）、后端 exe、前端 `cmd /c npm run dev`（命令见 §15 与 §12 第 8 轮）。
27. **页面级根容器 `w-screen`（=100vw）在有垂直滚动条时会横向溢出约 8px**（Windows 上 100vw 含滚动条宽）：`documentElement.scrollWidth > clientWidth`。→ 页面级根容器用 `w-full` 而非 `w-screen`（`HomeView` 已改）；固定全屏的 `Workbench`/`AdminView` 因 `overflow-hidden` 不滚动可保留 `w-screen`。
28. **内置浏览器（headless）里 `requestFullscreen()` 会失败**（`document.fullscreenElement` 始终为 null，Promise reject）。→ 全屏按钮用 `requestFullscreen().catch(() => ui.info(...))` 兜底 + `fullscreenchange` 事件同步状态，代码本身没问题，真实浏览器里正常；验收全屏时别把「无法进入全屏」当成 bug。
29. **Vue Flow 的 `GraphNode<T>` 泛型会触发 TS2589「Type instantiation is excessively deep」**（其 class 字段 `ClassFunc<GraphNode<...>>` 递归引用自身）。→ 自定义 `WFNode` interface（id/type/position/data/selected? + `[key:string]:unknown`），与 `applyNodeChanges`/`applyEdgeChanges`/`addEdge` 交互处用 `as unknown as GraphNode[]` cast，别继承 GraphNode。
30. **Vue Flow controlled 模式不能用 `v-model:nodes` + 手动 `applyNodeChanges` 双管**：`@nodes-change` 里手动 apply 会与 v-model 双重应用 changes，节点位置跳变。→ 用 `:nodes="..."` + `:apply-default="false"` + `@nodes-change="applyNodeChanges"` 的受控模式（`apply-default=false` 阻止 Vue Flow 自动 apply）。
31. **生成节点后连线不渲染，多半是 edge 的 source/target 与 node 的 id 对不上**：`makeNode(type,...)` 内部若再 `uid(type)` 生成新 id，而边用预先生成的 `startId` 作 source，两者随机值不同 → Vue Flow 解析不到 source 节点，`.vue-flow__edges` 直接为空（DOM 里只有 `.vue-flow__edge-labels`）。→ 边用的 id 必须和节点的 id 是同一个；`makeNode` 增加可选 `id` 参数显式传入。
32. **自动布局若内部也 `pushUndo`，会让「撤销」退不到位**：规划流程 = 先 `pushUndo`（空态）→ 生成节点 → `autoLayout()`，若 `autoLayout` 再 `pushUndo`（7 节点未布局态），undo 先回退的是「布局」而非「规划」，表现像「点了撤销没反应」。→ `autoLayout(recordUndo = true)` 加开关，规划内部传 `false`。
33. **网格里的缩略视频无 `preload="metadata"` 会立即拉全部视频源**：`AssetManager` 素材网格每个 `<video :src>` 若不带 `preload`，浏览器会立即下载所有视频全量（几十 MB 白烧首屏带宽）；`JobCard` 成功态已经写了 `preload="metadata"` + `poster` 所以没事。→ 网格缩略视频统一 `preload="metadata"` + `:poster="thumb_url"`，点击预览时再全量加载；图片侧统一 `loading="lazy"` 兜底。
34. **three.js 的类型坑**：① `THREE.Material` 基类型没有 `map` 属性，遍历 `mesh.material` 释放贴图时直接 `m.map` 报 TS2339 → 断言成 `THREE.MeshStandardMaterial` 再取 `map`；② `GLTFLoader/OBJLoader.load` 的 onError 回调参数被 TS 推断为 `{}`，`e.message` 报 TS2339 → 显式标注 `(e: unknown)` + `e instanceof Error ? e.message : '...'`；③ Vite dev 首次按需 `import('three')` 编译较慢（>2.5s），浏览器验收时异步组件 chunk 还没加载完，`getState` 可能读到旧视图 DOM → 点击进入 3D Studio 后至少等 4s 再断言 canvas/stage，别把「还没加载完」当成「没跳转」。
35. **konva 的类型坑 + 自动化环境 resize 限制**：① `Konva.Node` 不能直接传给 `Transformer.nodes()`（要求 `Shape[] | Group`）和 `Layer.add()`（要求 `Shape | Group | Layer`）→ `buildNode` 返回类型声明为 `Konva.Shape | null`，`transformer.nodes(nodes as Konva.Shape[])`；② `loadImage` 返回 `HTMLImageElement | null` 时 `new Konva.Image({ image })` 报 null 不匹配 → 返回类型声明非空 `HTMLImageElement`；③ 记录拖拽起点后要在下文读 `scale` → `drawStart` 类型定义一次性带 `scale` 字段，别用 `{...drawStart, scale}` 扩展（TS2353 会报多余属性）。④ **内置浏览器里 `Emulation.setDeviceMetricsOverride` 改 viewport 不派发 `window.resize`，且 tab 不可见时 rAF 暂停导致 `ResizeObserver` 也不触发**（手动改容器宽度 `fired=0`）→ 窄屏下 Konva Stage 无法在自动化环境验证自适应重绘，但代码本身「ResizeObserver + window resize 双兜底」正确、真实可见浏览器正常；验收窄屏只验证「无横向溢出」（`body.scrollWidth <= innerWidth`），别把「canvas 内部没重绘」误判为代码 bug。
36. **Pinia store 新增方法（如 `goAstra`/`goMultimodal`）在 dev server HMR 下不会热更新到已挂载组件**：TopBar 引用的 store 实例仍是旧版本，点击报 `Uncaught TypeError: $setup.ui.goAstra is not a function`，页面停在原地。→ 改完 `stores/ui.ts` 等 Pinia store 后，浏览器验收前**必须重启 dev server**（杀掉 5173 进程再 `npm run dev`），reload 页面不一定够；这也是「点击没反应」的常见根因，先看 `tab.dev.logs()` 确认是否 `xxx is not a function` 再动手改别的。另：marked 的 `parse()` 返回类型是 `string | Promise<string>`（同步模式用 `as string` 断言）；highlight.js 按需注册语言（`highlight.js/lib/core` + 具体语言模块），并 import `highlight.js/styles/github-dark.css` 提供 token 配色。
37. **`@mkkellogg/gaussian-splats-3d` 的三个坑**：① 库**没有 `getSplatCount()` 方法**（只有 `getSceneCount()`），读高斯点数报 `viewer.getSplatCount is not a function` → 用「.splat 每点固定 32 字节 → size/32」估算（.ply/.ksplat 无法仅凭大小估算，显示「—」）；② `addSplatScene` 的 `options.onProgress` 回调签名是 `(percentComplete, percentCompleteLabel, loaderStatus)`，其中 **percentComplete 是 0-100 不是 0-1**、第 3 参是状态枚举不是「已加载点数」→ 进度条要 `p / 100`，别把第 3 参当 total；③ `sharedMemoryForWorkers` 默认 `true` 依赖 SharedArrayBuffer，项目没配 COOP/COEP 响应头会报 `SharedArrayBuffer transfer requires self.crossOriginIsolated` → 构造 Viewer 时**必须 `sharedMemoryForWorkers:false` + `gpuAcceleratedSort:false`**（README 推荐两者同设 false 走纯 CPU/WASM 排序）。另：库的 `dispose()` 会 `document.body.removeChild(rootElement)`，切换场景用「dispose 后重建」而非 `removeSplatScene`（后者会重建 splatMesh 复杂易错）；自写 Node 脚本生成 .splat 时 `Buffer.writeFloatLE` 必须带 offset（不带则全部从 offset 0 覆盖写，产出全 0 文件）。

---

## 14. 已知限制 / 下一步可做

- 三方 Key 全为空，目前只能跑「本地模拟」；真实出图/出片需要填 `ARK_API_KEY` / `OPENAI_API_KEY` / `KLING_*` / `LLM_API_KEY`。
- 充值是真·模拟（直接加积分、写流水），没有接支付。
- 第 4 轮的大图只在 ≥768px 宽度实测，`<768px` 的紧凑版没实机点过。
- 示例库的 17 张预览图是 AI 生成的概念图（与模板提示词同方向），不是真实生成结果；想换成真出图，直接覆盖 `public/thumbs/<id>-<n>.jpg` 即可。
- `backend_legacy` / `frontend_legacy` 是第 0 轮原型，仅作参考，不参与构建，确认无用后可删。
- 可选增强：场景主图支持后台配置、任务批量导出、SSE 断线补偿、对象存储替换本地 `storage`；命令面板可加「最近打开 / 最近生成」分组，提示词灵感可接 LLM 生成（现在是本地固定句库）。

---

## 15. 常用命令速查

```powershell
# —— 手动启动三件套（start-all.ps1 在 PS5.1 下会因 Redis 空参数报错，别整脚本跑）——
$env:Path = 'C:\dev\nodejs;C:\dev\ffmpeg\bin;C:\dev\mysql\bin;' + $env:Path
# Redis（6379，去掉 --save ''）
Start-Process -FilePath 'C:\aistudio\tools\redis\redis-8.12.2\redis-server.exe' -ArgumentList '--port','6379' -WorkingDirectory 'C:\aistudio\tools\redis\redis-8.12.2' -WindowStyle Hidden
# 后端（8080）
Start-Process -FilePath 'C:\aistudio\backend\bin\ai-studio-server.exe' -WorkingDirectory 'C:\aistudio\backend' -WindowStyle Hidden -RedirectStandardOutput 'C:\aistudio\logs\backend.out.log' -RedirectStandardError 'C:\aistudio\logs\backend.err.log'
# 前端（5173）
Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npm.cmd run dev' -WorkingDirectory 'C:\aistudio\frontend' -WindowStyle Hidden -RedirectStandardOutput 'C:\aistudio\logs\frontend.out.log' -RedirectStandardError 'C:\aistudio\logs\frontend.err.log'

# 后端构建 + 重启
$env:Path = 'C:\Program Files\Go\bin;' + $env:Path
cd C:\aistudio\backend
$env:GOPROXY='https://goproxy.cn,direct'
go build -o bin\ai-studio-server.exe .\cmd\server
Get-Process ai-studio-server -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Process -FilePath 'C:\aistudio\backend\bin\ai-studio-server.exe' -WorkingDirectory 'C:\aistudio\backend' -WindowStyle Hidden

# 前端校验 + 构建
cd C:\aistudio\frontend
npm run typecheck
npm run build

# 数据库
& 'C:\dev\mysql\bin\mysql.exe' --user=aistudio --password=aistudio_pass --port=3307 --host=127.0.0.1 aistudio

# 健康检查
Invoke-RestMethod http://127.0.0.1:8080/api/health
```
