# AI Studio Workbench · 项目全量记忆（交接 / 还原手册）

> 这份文档的唯一目的：**换一台机器、换一个人、过半年回来，只看这一个文件就能把这个项目完整跑起来并继续迭代。**
> 最后更新：2026-12-21（第 1～4 轮迭代全部完成时）。命令、端口、账号、坑点都以本文为准；与代码冲突时以代码为准，并回来更新本文。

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
│  ├─ src\views\             AuthView / Workbench / AdminView
│  ├─ src\components\        业务组件（见 §9）+ admin\ 五个子页
│  ├─ src\stores\            auth / workbench / sse / ui / admin
│  ├─ src\data\              scenarios.ts（8 场景 25 模板）、heroes.ts（大图文案）
│  ├─ public\heroes\         8 张场景主视觉 1600×900 jpg（入库）
│  ├─ public\thumbs\         17 张示例库预览图 640×480 jpg（入库）
│  └─ dist\                  构建产物（**已入库**，2.3MB，nginx 可直接指到这里）
├─ scripts\                  dev-backend.ps1 / dev-frontend.ps1 / start-all.ps1 / stop-all.ps1
├─ deploy\nginx.conf         生产反代示例
├─ deploy\seed-data.sql      数据库快照（结构 + 数据，53 行，见 §6.1）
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

仓库里带了一份 2026-12-21 的库快照：mysqldump 8.0.28 导出，UTF-8 无 BOM，`--no-create-db --complete-insert --skip-extended-insert`（每行一条 INSERT，方便 diff 和手改），文件头有导入说明。内容 = 7 张表结构 + 53 行数据（与上表数据量一致）。

```powershell
# 库已存在时直接覆盖式还原（脚本内有 DROP TABLE IF EXISTS）
& C:\dev\mysql\bin\mysql.exe --user=aistudio --password=aistudio_pass --port=3307 --host=127.0.0.1 --default-character-set=utf8mb4 aistudio -e "source C:/aistudio/deploy/seed-data.sql"
```

- 已在原库上做过一次「导出 → 导回」实测：7 表行数、3 个账号积分（2295/295/300）、中文公告与充值套餐 JSON、任务提示词中文全部一致，导完 `/api/health` 立刻恢复 `status=ok`。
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

**技术**：Vue 3 `<script setup>` + TS + Pinia + Vue Router（`/` 单页，`ui.view` 切视图）+ Tailwind（自定义 `ink/brand/aqua/ok/warn/bad` 色板、`brand-grad`、`fade-up/pop/breathe/drift/sheen` 动画）。

**视图**
- `AuthView.vue`：未登录时的左右分栏登录/注册（`lg` 以下只留表单），注册页签受 `ui.registerEnabled` 控制。
- `Workbench.vue`：三栏工作台（下方结构）。
- `AdminView.vue`：管理后台外壳，左导航 5 项 + 内容区，`返回创作工作台`。

**工作台三栏**
- 左：功能模式（自由创作 / Agent 分镜）→ `ModelPicker` → `DynamicParamForm`（完全由 capabilities 渲染）→ 参考图槽。
- 中：**`ScenarioHero`（顶部场景大图）→ `ScenarioGallery`（场景库）→ `PromptComposer`（提示词 / 比例 / 风格 / 参考图 / 扣费预估）→ 画布工具条 + `JobCard` 瀑布流**；Agent 模式下换成 `StoryboardPanel`。
- 右：`AssetPanel` 资产库（可拖到参考图槽、可删除）。

**关键组件**

| 组件 | 作用 |
| --- | --- |
| `ScenarioHero.vue` | 顶部大图：徽标行 + 大标题（场景 slogan + AI 角标）+ 一句话说明 + 三步流程 + 两个按钮（套用首模板 / 查看 N 个模板）+ 底部 8 场景胶片条 |
| `ScenarioGallery.vue` | 8 个场景卡片横向滑轨，`activeId` 高亮，`@mouseenter` 发 `preview`，点击发 `activate` + `open`（交给 `ExampleLibrary`），标题栏有「全部 N 个示例」入口 |
| `ExampleLibrary.vue` | 示例库弹层（第 5 轮）：四组标签筛选 + 搜索 + 预览图网格，点卡片发 `apply`，父组件转成 `onApplyScenario` |
| `PromptComposer.vue` | 提示词区、负向提示词折叠、快捷比例、风格胶囊、扣费预估、Ctrl+Enter 提交 |
| `JobCard.vue` | 任务卡：进度 / 失败原因 / 重试 / 取消 / 下载 / 复制 / 用作参考 / 设为首尾帧 / 文档预览 |
| `PointsPanel.vue` | 积分弹窗：余额、流水（含「后台调整」）、充值套餐 |
| `TopBar.vue` | 品牌、项目切换、实时通道状态、积分胶囊、头像菜单（admin 才显示「管理后台」） |
| `ToastHost.vue` | 全局 toast |

**状态**
- `stores/auth.ts`：登录态、令牌持久化、`/auth/me`。
- `stores/workbench.ts`：models / projects / jobs / assets / 筛选 / `applyPreset`（按 `kind` + `provider_ready` 选模型）/ `applySSE`。
- `stores/sse.ts`：`EventSource` 连接、断线重连、按 `currentProjectId` 重连。
- `stores/ui.ts`：`view`（workbench/admin）、站点配置 `site/siteName/announcement/registerEnabled/signupBonus`、`openPoints()`、toast。
- `stores/admin.ts`：后台五个子页的数据与操作。

**示例库与标签（第 5 轮）**
- 数据侧：`scenarios.ts` 的 `ScenarioTemplate` 增 `tags: string[]` + `thumb?: string`；`EXAMPLES` 把 25 条模板摊平成 25 个示例（id 形如 `ecom-1`），`buildTagGroups()` 从真实数据里取四组标签的值（场景 / 类型 / 风格 / 比例），保证不会出现空结果标签。
- 交互：`Workbench.vue` 持有 `libraryOpen` + `libraryScene`，`openLibrary(id)`（`''` = 看全部）；`ScenarioGallery` 点卡片发 `open(id)`、点「全部示例」发 `open('')`、`ScenarioHero` 点「查看 N 个模板」也走同一个 `openLibrary(id)`。
- 筛选语义：**组间且、组内或**；场景与类型单选（再点取消），风格与比例可多选叠加；另有标题 / 标签关键词搜索。
- 预览图：图像 / 视频模板用真实图 `public/thumbs/<场景id>-<序号>.jpg`（640×480，17 张约 0.76MB），文档模板用 HTML 小样卡（标题 + MD 徽标 + 灰条），避免 AI 生成中文乱码。

**场景与大图的同步机制（第 4 轮）**
- 场景状态只有一份：`Workbench.vue` 的 `activeSceneId`，`ScenarioHero` / 胶片条 / `ScenarioGallery` 共用。
- 点胶片条 → `activeSceneId` 变；点场景库卡片 → 同步变并打开该场景示例库；鼠标划过场景库 → `previewSceneId` 先预览，移开回落；点大图「套用」= 套用该场景第一条模板（同一个 `onApplyScenario`，模型/比例/风格/提示词一起切）；点「查看 N 个模板」→ `openLibrary(id)`。
- 主图 `public/heroes/<sceneId>.jpg`（1600×900，8 张，约 1.3MB 合计），文案在 `src/data/heroes.ts`（`slogan / sub / steps`）。换图直接覆盖同名文件；加新场景要在 `scenarios.ts` + `heroes.ts` 各加一条（没配图会回落场景名）。

**视觉规范**：深色（`#05060A` 底）、`brand #7C5CFF → aqua #22D3EE` 渐变、圆角 12–16px、卡片渐变描边、按钮流光、极光漂移、生成中扫描线、文档纸面质感。详见 `AGENTS.md` 第 6 节。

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
| `demo` | `demo123456` | admin | 2295 | 演示主账号，ID 固定 `local-user`，承接最早的项目与任务 |
| `visual` | （第 2 轮建的验收号） | user | 295 | 界面验收留存的资产 |
| `tester281` | — | user | 300 | 第 3 轮后台测试号（调过积分后已还原） |

---

## 12. 迭代历史（5 轮，已全部完成并验收）

1. **第 1 轮 · 工作台本体**：Go 后端（11 个模型、适配器、Redis 队列、ffmpeg、SSE）+ Vue3 深色三栏工作台 + 图像/视频/文档三类任务 + 8 场景 24 模板 + Agent 分镜 + 积分扣费 + 资产库；Windows 本地装好 Go/Node/MySQL/Redis/ffmpeg，写了启动脚本与 README/AGENTS。
2. **第 2 轮 · 注册登录 + 积分体系**：`ai_users`、bcrypt、HMAC 令牌、邀请赠送、积分流水、充值套餐、`PointsPanel`、`AuthView`。
3. **第 3 轮 · 管理后台**：`/api/admin/*` 10 个接口 + `AdminView` 五个子页（概览 / 用户 / 流水 / 模型定价 / 系统配置）；`ai_settings` 成为配置唯一来源；`requireAuth` 改查库装载用户并拦停用；后台五项安全兜底逐条回归。
4. **第 4 轮 · 顶部场景大图**：`ScenarioHero`（大图 + 标题 + 三步流程 + 双按钮 + 胶片条）、8 张 1600×900 主视觉、`heroes.ts` 文案、与场景库双向同步 + 悬停预览。
5. **第 5 轮 · 示例库（标签 + 预览图）**：`ScenarioTemplate` 加 `tags`/`thumb`、`EXAMPLES` 摊平成 25 个示例、`buildTagGroups()` 四组标签、`ExampleLibrary.vue` 弹层（组间且 / 组内或、场景与类型单选、风格与比例多选、关键词搜索）、17 张 640×480 预览图入 `public/thumbs/`、8 条文档模板用 HTML 小样卡；同时把「模板数 24」这个旧数改成 25（4+3+3+3+3+3+2+4）。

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

---

## 14. 已知限制 / 下一步可做

- 三方 Key 全为空，目前只能跑「本地模拟」；真实出图/出片需要填 `ARK_API_KEY` / `OPENAI_API_KEY` / `KLING_*` / `LLM_API_KEY`。
- 充值是真·模拟（直接加积分、写流水），没有接支付。
- 第 4 轮的大图只在 ≥768px 宽度实测，`<768px` 的紧凑版没实机点过。
- 示例库的 17 张预览图是 AI 生成的概念图（与模板提示词同方向），不是真实生成结果；想换成真出图，直接覆盖 `public/thumbs/<id>-<n>.jpg` 即可。
- `backend_legacy` / `frontend_legacy` 是第 0 轮原型，仅作参考，不参与构建，确认无用后可删。
- 可选增强：场景主图支持后台配置、模板收藏、任务批量导出、SSE 断线补偿、对象存储替换本地 `storage`。

---

## 15. 常用命令速查

```powershell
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
