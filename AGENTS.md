# AGENTS.md — AI Studio 图片/视频生成智能体网页工作台

> 本文件是本仓库的唯一工程规范来源（适用于 **Trae / WorkBuddy** 等 AI 编程工具；Trae 同步引用 `.trae/rules/project_rules.md`）。
> 运行环境约定：**所有依赖均直接安装在 Windows 本地，不使用 Docker / Docker Compose**。
> 在规划、生成或重构代码前，必须严格遵守本文件中的架构、协议、状态机与 UI 约定。

---

## 1. 项目定位与核心原则

本项目是一个**支持多模型自由切换的图片/视频生成智能体网页工作台**（AI Studio Workbench）。

核心设计哲学：
1. **模型能力驱动 UI**：前端表单严格根据后端下发的 `capabilities` 动态渲染，禁止在前端写死某个模型的参数表单。
2. **统一适配器层**：所有图片/视频厂商（OpenAI、FLUX、Stable Diffusion/ComfyUI、可灵、Seedance 等）必须通过 `MediaProviderAdapter` 接口封装，业务层与 Agent 层不得直接调用第三方 SDK。
3. **异步状态机优先**：无论是同步图模还是异步视频模型，统一走 `POST /api/jobs -> 本地 Redis 队列 -> Worker 执行 -> DB 状态更新 -> SSE 推送前端`。
4. **防竞态与账务安全**：所有状态流转必须受终态保护（乐观锁 + Redis 分布式锁），禁止晚到回调覆盖 `canceled` 状态。

---

## 2. 技术栈、Windows 本地依赖与目录规范

- **操作系统与运行方式**：Windows 10/11 原生安装（PowerShell 直接启动，无容器层）
- **后端**：Go 1.23 (Gin) + `database/sql`（原生 SQL，不用 ORM）
- **队列与缓存**：本地 Windows `redis-server` + 自研 Worker（Redis List `ai:jobs:queue` + 每 2s 轮询兜底，**不使用 asynq**）
- **数据库**：本地 Windows `MySQL` 8.0（独立实例 `MySQL-AIStudio`，端口 **3307**）
- **媒体处理**：本地 `ffmpeg`（视频合成、抽帧封面，须在系统 `PATH` 中）
- **反代与静态托管**：本地 `nginx`（SSE 必须关闭 `proxy_buffering`）
- **对象存储**：本地 `storage/` 目录经 `/media` 暴露（字段仍按 URL 契约设计，禁止存 Base64）
- **前端**：Vue 3 + TypeScript + Tailwind CSS + Pinia（Dark Studio 深色创作工具风格）

```text
/
├── AGENTS.md                        # 全局工程规范（唯一源）
├── .trae/rules/project_rules.md     # Trae 自动加载规则（同步/复制自 AGENTS.md）
├── README.md                        # 部署、启动、Key 配置与排错说明
├── .env / .env.example              # 本地 MySQL / Redis / 模型 Key 配置
├── scripts/                         # start-all / dev-backend / dev-frontend / stop-all
├── backend/
│   ├── cmd/server/main.go           # 入口：初始化 DB/Redis/适配器/Worker/HTTP
│   ├── internal/api/                # HTTP 路由、参数校验、SSE 端点、auth.go/points.go
│   ├── internal/auth/               # bcrypt 密码哈希 + HMAC 令牌签发/校验
│   ├── internal/adapters/           # 统一模型适配器（mock/openai/ark/kling/comfyui/llm）
│   ├── internal/agent/              # 意图路由、分镜拆解、自动选模
│   ├── internal/worker/             # 队列消费、状态流转、防竞态、失败退还积分
│   ├── internal/{models,store,media,lock,queue,sse,db,config,seed}/
│   └── migrations/                  # MySQL DDL 迁移脚本
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── DynamicParamForm.vue # 核心：按 capabilities 动态渲染表单
│   │   │   ├── ScenarioGallery.vue  # 场景库：8 场景 / 24 模板，一键套模型+比例+提示词
│   │   │   ├── JobCard.vue          # 画布任务卡片（图像/视频/文档三种预览分支）
│   │   │   ├── PointsPanel.vue      # 积分面板：余额 / 三档套餐 / 流水（Teleport 全局弹窗）
│   │   │   └── AssetPanel.vue       # 右侧资产库（含 .md 文档资产）与参考图拖拽槽位
│   │   ├── data/scenarios.ts        # 场景模板数据（新增场景只改这里）
│   │   ├── views/AuthView.vue       # 登录 / 注册双标签页（品牌区 + 表单）
│   │   ├── views/Workbench.vue      # 三栏工作台主视图
│   │   ├── stores/                  # Pinia 状态（auth 登录态与积分、模型、项目、SSE 任务流）
│   │   └── api/                     # 类型安全的后端接口封装（自动带 Bearer，401 统一登出）
└── deploy/nginx.conf                # 本地 Windows Nginx 反代与 SSE 配置参考
```

---

## 3. 核心数据库表（MySQL）

* `ai_models`：模型注册表（`id`, `provider`, `task_type`, `display_name`, `capabilities_json`, `cost_per_unit`, `enabled`, `sort_order`）
* `ai_projects`：工作空间/项目（`id`, `user_id`, `title`, `agent_state_json`, `created_at`）
* `ai_jobs`：生成任务表（`id`, `project_id`, `parent_job_id`, `model_id`, `provider_request_id`, `status`, `prompt`, `params_json`, `result_url`, `thumb_url`, `error_msg`, `cost_actual`, `cancel_requested_at`, `upstream_cancel_status`, `created_at`, `finished_at`, `version`）
* `ai_assets`：资产库表（`id`, `project_id`, `job_id`, `asset_type`, `tag`, `url`, `created_at`）
* `ai_users`：账号表（`id`, `username` 唯一, `email`, `nickname`, `password_hash`(bcrypt), `role`(admin|user), `status`(1 正常 / 0 停用), `points`, `created_at`, `last_login_at`）
* `ai_point_logs`：积分流水（`id`, `user_id`, `delta`, `balance_after`, `kind`(signup_bonus|recharge|consume|refund|adjust), `reason`, `job_id`, `created_at`）
* `ai_settings`：系统配置 KV（`k` 主键, `v` TEXT, `updated_at`），键为 `site_name / announcement / signup_bonus_points / token_ttl_hours / register_enabled / recharge_packages`，读取时与默认值合并，缺行即用默认

### 3.1 鉴权与积分铁律

1. **登录态**：HMAC-SHA256 无状态令牌（`internal/auth`），`Authorization: Bearer <token>`；SSE 走 `?token=`；`requireAuth` 之外只允许 `/health /providers /models /auth/* /points/packages` 公开。
2. **数据归属**：projects / jobs / assets / agent plan 的读写都必须校验 `user_id`，越权返回 403；禁止只按 id 直查。
3. **扣费时机**：`POST /api/jobs` 与 `/retry` 在建任务后**预扣**（`store.AdjustPoints` 原子 `UPDATE ... WHERE points >= ?`），不足返回 `402 + code=insufficient_points`；入队失败立即退还。
4. **退还**：进入 `failed` / `blocked` / 用户取消导致的 `canceled` 时由 `store.RefundJobPoints` 按 `job_id + kind=consume` 幂等退还，并广播 SSE `points.updated`。
5. **积分换算**：`pointsPerYuan = 100`，`points = round(cost_per_unit * 100)`，图像按 `n` 倍乘；零价模型（`mock` / `comfyui`）有各自的演示价 / 免费策略，改价只改 `internal/api/points.go`。
6. **后台权限**：`/api/admin/*` 统一 `requireAuth + requireAdmin`（`role=admin`，否则 403）；后台写入的用户变更必须保留兜底：不能停用 / 删除自己，不能降级或删除最后一个管理员。停用后 `requireAuth` 直接 403，令牌不作废但无效。
7. **配置唯一来源**：站点名 / 公告 / 注册开关 / 赠送积分 / 令牌时长 / 充值套餐都读 `ai_settings`（`api.loadSettings`），**不要再读 `d.Cfg` 的同名项**（仅作为首次默认值）；`seed.Ensure` 只插入缺失模型，禁止 `ON DUPLICATE KEY UPDATE` 覆盖后台改过的字段。

---

## 4. 任务状态机与防竞态铁律

合法状态枚举（严禁自行发明新状态字符串）：
`queued` | `running` | `canceling` | `canceled` | `succeeded` | `failed` | `blocked`

**状态流转约束**：

1. 仅允许 `queued -> running | canceled`、`running -> canceling | canceled | succeeded | failed | blocked`、`canceling -> canceled | failed`。
2. **终态不可逆**：`canceled`、`succeeded`、`failed`、`blocked` 为终态。Webhook 回调或定时轮询写入前，**必须先检查 DB 当前状态**；若已是 `canceled`，严禁覆盖回 `succeeded`（晚到结果仅记日志或打 `orphan` 标签待过期清理）。
3. **取消接口幂等**：`POST /api/jobs/{id}/cancel` 重复调用返回 `200 OK` + 当前状态；必须加 Redis 分布式锁（`job:lock:{id}`）防取消与回调并发写库。
4. **重新生成**：用户取消后点重试，必须创建**全新的 `job_id`**，禁止复用旧任务。
5. **安全审核拦截**：触发上游内容审核（如 OpenAI `safety_system`）时，状态归类为 `blocked`，前端提示"触发审核，建议切换 FLUX 或开源模型重试"，不要报系统异常。

---

## 5. 模型适配器层规范

所有新增模型必须在 `backend/adapters/` 实现统一接口：

* `Provider() -> string`：厂商标识。
* `Capabilities() -> Capabilities`：返回能力描述（参数规格、参考图支持、同步/异步、是否可取消）。
* `Submit(req) -> SubmitResponse`：参数白名单校验（剥离未知字段），返回上游 `provider_request_id`。
* `Poll(provider_request_id) -> GenResult`：查询异步任务状态。
* `Cancel(provider_request_id) -> bool`：尽力取消；不支持硬取消的上游默认返回 `false`。

**协议抹平要求**：

* 前端统一传递 `ref_images` 数组，由各 Adapter 内部翻译为 OpenAI/FLUX 多图编辑或 SD/ComfyUI 的 `img2img`/`ControlNet` 参数。
* 同步返回的图像 API（如 OpenAI）也必须在 Worker 内异步执行并更新 DB/SSE，前端不感知同步或异步差异。

---

## 6. 前端 UI 与视觉规范（拉平国产模型审美）

1. **整体风格**：专业创作工具的深色主题（Dark Studio Theme，深灰黑背景 `#0d0e11` + 低饱和度边框 + 高对比度主操作按钮，主色 `#6c8cff`→`#8b5cf6` 渐变）。
2. **三栏布局**：
   - **左栏**：模式切换（自由创作 / Agent 分镜）、模型选择器、`<DynamicParamForm>` 动态参数区、参考图槽位。
   - **中栏**：场景主视觉大图（`ScenarioHero`，随场景切换）→ 场景库（`ScenarioGallery`，8 场景 / 25 模板一键套用）→ 提示词输入 + 生成流画布（`JobCard` 瀑布流），支持"以图生图 / 设为首尾帧 / 换模型重跑 / 取消生成 / 文档预览"；画布可按 全部 / 图像 / 视频 / 文档 过滤。
   - **右栏**：项目资产库（角色/场景/风格参考图 + `.md` 文档资产），支持拖拽到左栏参考图槽位。
3. **实时更新**：通过 `EventSource` 订阅 `/api/events` 更新任务状态，断线自动重连；禁止使用高频 `setInterval` 轮询全量列表。
4. **诚实交互**：点"取消生成"时立刻在 UI 置灰/隐藏，不卡等上游接口超时；文案提示"若模型已开始渲染，可能仍会产生少量费用"。
5. **任务类型**：`task_type` 目前为 `image | video | doc`。新增 `doc` 分支时，前后端、`JobCard` 预览、`AssetPanel` 卡片、画布过滤器都要同时覆盖；文档任务不拼图像风格的「负向提示词」，`api/jobs.go` 里已单独短路。
6. **视觉特效**：极光漂移（`.aurora::before`）、卡片渐变描边（`.card-surface::after`）、主按钮流光（`.btn-primary::after`）、生成中扫描线（`.scanline`）、文档纸面（`.card-doc / .doc-surface`）都在 `src/style.css`；关键帧在 `tailwind.config.js`。注意：**滚动容器内的卡片不要用 `backdrop-filter`**，实测会让后续兄弟节点不绘制。
7. **账号相关界面**：未登录时 `/` 直接渲染 `AuthView`（左品牌区 + 右登录/注册表单，`lg` 以下只留表单），登录后 `App.vue` 用 `ui.view` 六视图切换（`home | workbench | admin | agent | gallery`，第 8 轮起默认进 `home`），先落到 `HomeView`（创作首页）再「进入工作台」；顶栏右侧是「积分胶囊 + 头像菜单」，菜单用 `Teleport to body` + `fixed` 定位——**顶栏有 `backdrop-blur`，溢出顶栏的绝对定位子节点会被裁掉**，桶装下拉一律 Teleport；积分弹窗入口统一走 `ui.openPoints()`，`402 insufficient_points` 也会自动打开它。
8. **管理后台界面**：`ui.view`（`workbench | admin`）切换顶层视图，`App.vue` 里 `admin` 且 `role=admin` 才渲染 `AdminView`（左侧导航 + 顶栏 + 内容区，子页在 `src/components/admin/`）。**后台 shell 的 header / aside 故意不用 `backdrop-blur`**：实测 `backdrop-filter` 会让同屏内容区的大块卡片整片不绘制（截图与真实浏览器都可能复现），要半透明底色就上实色 `bg-ink-900`。行内保存的表格用「drafts 草稿对象 + watch 初始化」，不要在模板里 `v-model` 调用函数创建对象（渲染期改响应式会抖动）。
9. **顶部场景主视觉**：`ScenarioHero` 放在中栏最上方（仅「自由创作」模式），主图是 `public/heroes/<sceneId>.jpg`（8 张 1600×900，构建时拷进 `dist/heroes/`），文案在 `src/data/heroes.ts`。**场景状态只有一份**：`Workbench.vue` 的 `activeSceneId`，大图、底部胶片条、场景库三处共用；场景库 `@mouseenter` 发 `preview` 做悬停预览，`@mouseleave` 清空回落到已选场景；大图「套用」等价于点该场景第一条模板（走同一个 `onApplyScenario`，模型 / 比例 / 风格 / 提示词一起切）。
   - **主图进场动画不要用透明度**：内置浏览器截图或后台标签页里 CSS 动画会被暂停在 `from` 帧，`opacity:0` 会让整块大图直接不可见（本轮实测），所以 `heroIn` 只做 `scale(1.05) → none`，任何情况下图片都在。
   - 胶片条与场景库都要避开 `loading="lazy"`：横向滚动容器里懒加载不一定触发，缩略图会一直是空框。
   - 用内置浏览器验收时，**过渡动画可能停在起始帧**（截图里高亮还在上一个场景、`getComputedStyle` 也读到旧边框色），临时插入 `<style>*{transition:none!important;animation:none!important}</style>` 再截图才能看到最终态，验收完删掉并刷新。
10. **示例库（标签 + 预览图）**：`src/components/ExampleLibrary.vue`，数据由 `scenarios.ts` 的 `EXAMPLES`（25 条模板摊平）与 `buildTagGroups()`（场景 / 类型 / 风格 / 比例四组）驱动。
   - **组间且、组内或**；场景与类型只能单选（再点取消），风格与比例可多选叠加；每组都有「全部」重置 + 顶部关键词搜索。
   - 每条模板在 `ScenarioTemplate` 上带 `tags: string[]`（2–4 个语义标签，卡片下方展示、也参与搜索）和可选 `thumb`；**加模板必须补 tags**，否则该条在标签视图里会显得很"素"。
   - 预览图路径固定 `public/thumbs/<场景id>-<序号>.jpg`（640×480、JPEG q82、4:3 居中裁切），序号 = 模板在该场景内的顺序；`public/thumbs` 会被 Vite 原样拷进 `dist/thumbs/`。换图直接覆盖同名文件。
   - **禁止用文生图造中文文案小样**（必乱码）；文档型模板（`kind=doc`）不配 `thumb`，由组件渲染 HTML 小样卡（标题 + MD 徽标 + 灰条 + 表格块）。
   - 弹层一律 `Teleport to body`；验收前先 `reload()`——HMR 可能残留旧弹层节点，`getByRole` 会点到被遮住的元素，改按 AX 索引点。
   - 第 6 轮增：收藏（`localStorage['ai-studio-fav-examples']`，卡片右上角星标 + 头部「收藏 N」切只看收藏）、「手气不错」随机套用当前筛选结果、`Esc` 关闭。
11. **指挥台与快捷键（第 6 轮）**：
   - `CommandPalette.vue`（`Ctrl/Cmd+K`，全局态 `ui.paletteOpen` / `ui.togglePalette()`）：场景切换 / 快捷操作 / 模型切换三组，↑↓ Enter Esc，输入即过滤；父组件必须监听 `@scene @model @library @random @focus-prompt @refresh @new-project` 全部 7 个事件（`Workbench.vue` 已接）。
   - `Lightbox.vue`（`z-[100]`，`bg-black/90 backdrop-blur-sm`）：props `open/items/index`，emits `update:open/update:index/useRef`；左右键切换、空格或点击缩放、Esc 关闭；`useRef` 由父组件 `onUseRef` 统一 toast，灯箱内不重复提示。任务卡 `JobCard @preview(job)` 与资产卡 `AssetPanel @preview(asset)` 是入口。
   - 全局键：`/` 聚焦提示词（排除输入控件与已开弹层）；灯箱/示例库各自在 `onMounted` 挂 `keydown`、`onBeforeUnmount` 移除。
   - 任务完成提醒：`Workbench` 里 `watch` `store.jobs` 的 `id:status` 串并用 `Map` 记旧状态，只在 `queued/running/canceling → succeeded|failed`、`canceling → canceled` 时弹 toast；初始加载不弹。
   - 提示词区 `PromptComposer.vue`：「灵感」「润色」「历史」三按钮；历史存 `localStorage['ai-studio-prompt-history']`（最多 10 条，提交时记录）；字数上限 1000；聚焦/拖拽时整块加 `.composer-glow` / `.composer-drop`；保留 `defineExpose` 的 `addRef / clear / setPrompt / setStyle / focus / inspire / polish`。
   - 顶栏 `TopBar.vue`：命令面板按钮（`md` 起显示图标 + `Ctrl K` 键帽，`2xl` 才显示「命令面板」文字），环境芯片按 lg/xl/2xl 逐级显示避免 1280 宽度换行；积分余额数字滚动（`shownBalance` + rAF 缓动 + `setTimeout` 兜底，后台标签页 rAF 暂停也能落到正确值）+ `.flash-ok`。
12. **视觉特效（第 6 轮补齐，都在 `src/style.css` 与 `tailwind.config.js`）**：`.aurora`（极光 + 26px 点阵 + 顶线）、`.orb` 光球、`.text-grad` / `.text-grad-warm` 流动渐变字、`.logo-orbit` logo 光环、`.hero-beam` / `.hero-spark` 主视觉扫光与光点、`.shine` hover 扫光、`.kbd` 键帽、`.palette-panel`、`.composer-glow` / `.composer-drop`、`.toast-bar`、`.flash-ok`；`prefers-reduced-motion` 下循环动画全部关闭。**关键可见性（Toast、主图）不要依赖 `opacity:0` 的进场动画**；Toast 进入用 `translate/scale`，不要再加 `opacity-0`。
13. **Tailwind 透明度只写 5 的倍数**：`/12 /72 /92 /98` 都不生成 CSS。第 6 轮踩到 `bg-black/92`（灯箱遮罩透明）与 `via-ink-950/72`（渐变中段失效），已改为 `/90`、`/70`。新增类后建议在 `dist/assets/index-*.css` 里搜类名转义确认生成。
14. **留存闭环（第 7 轮，纯前端 + localStorage，不动后端）**：
    - `stores/me.ts`：本地统计 `ai-studio-me:<username>`（`{generations, scenes[], inspires}`）+ 已解锁成就 `ai-studio-ach:<username>`；`ACHIEVEMENTS` 8 个（生成 1/10/25、场景 3/6、收藏 1/5、灵感 1）。埋点：`Workbench` 提交成功 `recordGeneration`（分镜每镜头各一次）、切场景统一走 `onSelectScene(id)` 调 `recordScene`、`onPaletteRandom` `recordInspire`；`PromptComposer.inspire()` `recordInspire`；`ExampleLibrary.toggleFav` 收藏后 `recordFav`。`recordXxx` 内部 `persist()` + `check()`（新解锁弹 toast）；`load()` 静默补解锁达标项，不弹 toast。
    - `Achievements.vue`（`ui.achievementsOpen` / `openAchievements()/closeAchievements()`，`Teleport to body`、`z-[85]`）：头像 + 称号徽章 + 4 张统计卡 + 8 成就网格（已解锁发光、未解锁进度条）；入口在 `TopBar` 头像菜单与 `CommandPalette`「我的创作与成就」。
    - `WelcomeBanner.vue`（中栏顶部、公告条下方）：`localStorage['ai-studio-welcome:<username>']` 按日期记「今天已看」，时段问候 + 建议 + 三个 CTA（手气不错 / 来点灵感 / 逛示例库），`dismiss()` 写当天日期。
    - 空画布空态重做为「光晕图标 + 3 个 CTA 快捷卡 + 键位提示」，CTA 用 `.cta-card`（hover 抬升），自由创作第三卡是「来点灵感」、分镜模式是「切自由创作」。
    - 新增样式类：`.topbar-beam`（顶栏底部流动光带，挂在 header 上）、`.welcome-card`（hover 点亮）、`.ach-unlocked`（发光）、`.cta-card`（抬升）；都在 `src/style.css`，`prefers-reduced-motion` 里一并关闭。
    - **`window.prompt` 会卡死内置浏览器自动化**（第 7 轮实测）：点「新建项目」弹原生框后渲染进程挂起、`reload/getTab/evaluate` 全超时且无干净恢复入口。→ 验收前先 `evaluate` 覆盖 `window.prompt`，或直接 `fetch` 调 API 绕开；建议后续把「新建项目」的 `window.prompt` 换成页面内弹层。
15. **创作首页（第 8 轮，纯前端，不引入 vue-router）**：
    - `HomeView.vue` + `components/home/` 下 5 个子组件（`HomeHero` 电影级 Hero / `HomeStats` 真实统计 / `StudioEntries` 四入口 / `TemplateCarousel` 精选模板横滚 / `RecentWorks` 最近创作画廊）。首页数据只信 `api.jobs({limit:60})`（不传 project_id = 当前用户全部任务）与 `auth` 余额，**禁止伪造统计**。
    - **场景状态只有一份**（第 8 轮提升到 `stores/workbench.ts` 的 `activeSceneId` + `setScene(id)`），首页胶片条与工作台 `ScenarioHero/ScenarioGallery` 共用；`Workbench.vue` 里 `activeSceneId` 用 `computed(() => store.activeSceneId)`，改场景一律 `store.setScene(x)`。
    - **首页 → 工作台跳转用 `pendingEntry`**（`stores/workbench.ts`）：`{mode?, sceneId?, taskFilter?, applyTemplate?, exampleId?}`；`HomeView` 写进 store，`Workbench.bootstrap()` 后消费一次并清空（切 mode/scene/taskFilter，并按需套场景第一模板或指定示例）。跳转映射见 `docs/PROJECT_MEMORY.md` §9。
    - **页面级根容器用 `w-full` 不要 `w-screen`**：`w-screen`（100vw 含滚动条）在页面有垂直滚动条时会横向溢出约 8px（第 8 轮实测），已把 `HomeView` 根容器改成 `w-full`。
16. **图片/视频创作工作台专业级升级（第 9 轮，纯前端，后端零改动）**：
    - **左右栏折叠**：`Workbench.vue` 的 `leftCollapsed/rightCollapsed` 控制 aside 显隐（桌面端 `PanelLeftClose/PanelRightClose` 收起，工具条出 `PanelLeftOpen/PanelRightOpen`「展开」按钮）；窄屏沿用既有 `drawer` 抽屉，不要混用。
    - **生成历史抽屉**：`historyOpen` + `Teleport to body`，倒序 `store.jobs`（按 `created_at`），复用 `STATUS_META` 显示状态点/文案，点成功项走 `onJobPreview`。
    - **全屏**：`requestFullscreen().catch(() => ui.info(...))` + `fullscreenchange` 同步 `fullscreen` ref；内置浏览器（headless）不支持全屏属环境限制，别当 bug。
    - **任务卡三件套**：任务 ID 短 8 位 + 点击复制完整 id（`JobCard` 发 `copyId` 用 `navigator.clipboard`）；复制提示词（`copyPrompt`）；收藏走父组件 `toggleFav` 写 `localStorage['ai-studio-fav-jobs']`（与示例收藏 `ai-studio-fav-examples` 分开），工具条星标切「只看收藏」。
    - **提示词 `示例` + `清空`**：示例下拉按 `isDoc/video/image` 三套句库（复用 `INSPIRE_*`），点外部关闭（`onDocPointer` 一并处理 `exampleWrap`）；`clearAll` 清 prompt/negative/style。
    - **分镜增删排序**：`StoryboardPanel` 的 `addShot/removeShot/moveShot/updateDuration`，增删排序后 `renumber()` 重排 `index`（1..n）；**提交仍逐镜头各建一个 job（`parent_job_id` 关联），不整体提交**，`/agent/plan` 只负责拆镜头。
    - **禁止伪造进度 / 死参数**：进度只用后端真实 `job.progress`（mock 引擎 5%→100% 递增）；后端 `sanitizeParams` 只保留 `capabilities.params` 声明过的字段，`seed`（非 comfy）、`motion`（镜头运动）、`生成变体` 后端不支持 → 不做死参数，任务状态机（`queued→running→succeeded|failed|blocked`、`canceling→canceled`、重试建新 job_id）一律不动。
17. **Agent Studio + Creative Gallery（第 10 轮，纯前端 + localStorage，后端零改动）**：
    - **Vue Flow 三铁律**：① 节点类型别继承 `GraphNode<T>`（TS2589 递归深度过深），用自定义 `WFNode` interface + `as unknown as GraphNode[]` cast；② 受控模式用 `:nodes` + `:apply-default="false"` + `@nodes-change` 手动 apply，不要 `v-model:nodes` 双管；③ 边的 `source/target` 必须与节点的 `id` 是同一个（`makeNode` 增加显式 `id` 参数），否则连线不渲染（DOM 里只有 `.vue-flow__edge-labels` 没有 `.vue-flow__edges`）。
    - **执行诚实性（硬约束）**：后端只有 `image/video/doc` 三类可执行节点（走 `POST /api/jobs` + SSE 真实追踪）；`llm/agent` 是「未接后端」占位节点（运行标 failed + note，**绝不假装执行成功**）；`start/input/prompt/output` 是纯前端逻辑节点。**不伪造百分比进度**——后端无百分比就显示阶段状态（queued/running/…）。
    - **撤销/重做**：快照栈（MAX_UNDO=50），`pushUndo` 在 add/remove/位置拖拽结束/connect 前；**自动布局内部不要重复 pushUndo**（`autoLayout(recordUndo=false)` 供规划/内部调用），否则「撤销」先退布局而非退规划。
    - **数据模型与接口边界**：`types/workflow.ts` 的 `Workflow`（nodes/edges）JSON 形态即未来 Go 后端 `workflows/workflow_nodes/workflow_edges` 三表的落库契约；`copyWorkflow` 输出 JSON 供后端落库。后端目前**无 workflow 接口**，工作流只落 `localStorage['ai-studio-workflows']`。
    - **Gallery 数据真实性与隔离**：画廊/资产只信 `api.jobs({limit:200})`（不传 project_id=当前用户全部任务）+ `api.assets()`，收藏复用 `ai-studio-fav-jobs`；后端 assets 只有单值 `tag`（`ref`/`output`/自定义）且无 patch/批量 → 改分类弹「不支持」提示，作品「删除」= 删除关联资产（任务记录保留，后端无 `DELETE /api/jobs/:id`）。
    - **标签中英映射**：后端 `tag` 存英文 `ref`/`output`，UI 显示「参考/输出」；AssetManager 的 `TAGS` 用 `{value,label}` 数组，别把中文标签当成后端值直接筛选。

---

## 7. 常用命令（Windows 本地修改后必须验证）

```powershell
# 一键启动（MySQL 3307 -> Redis 6379 -> 后端 8080 -> 前端 5173）
# ⚠ start-all.ps1 在 PowerShell 5.1 下会因 Redis `--save ''` 空参数报错，改用下面手动三连（第 8 轮实测）
powershell -ExecutionPolicy Bypass -File C:\aistudio\scripts\stop-all.ps1

# 手动启动三连（PS5.1 可用）：Redis / 后端 / 前端
$env:Path = 'C:\dev\nodejs;C:\dev\ffmpeg\bin;C:\dev\mysql\bin;' + $env:Path
Start-Process -FilePath 'C:\aistudio\tools\redis\redis-8.12.2\redis-server.exe' -ArgumentList '--port','6379' -WorkingDirectory 'C:\aistudio\tools\redis\redis-8.12.2' -WindowStyle Hidden
Start-Process -FilePath 'C:\aistudio\backend\bin\ai-studio-server.exe' -WorkingDirectory 'C:\aistudio\backend' -WindowStyle Hidden -RedirectStandardOutput 'C:\aistudio\logs\backend.out.log' -RedirectStandardError 'C:\aistudio\logs\backend.err.log'
Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npm.cmd run dev' -WorkingDirectory 'C:\aistudio\frontend' -WindowStyle Hidden -RedirectStandardOutput 'C:\aistudio\logs\frontend.out.log' -RedirectStandardError 'C:\aistudio\logs\frontend.err.log'

# 服务状态
Get-Service MySQL-AIStudio
Test-NetConnection 127.0.0.1 -Port 3307 -InformationLevel Quiet

# 后端构建（必须带 GOPROXY）
cd C:\aistudio\backend
$env:GOPROXY='https://goproxy.cn,direct'
go build -o bin\ai-studio-server.exe .\cmd\server
go vet ./...

# 前端类型检查与构建（npm 用 npmmirror）
cd C:\aistudio\frontend
npm run typecheck
npm run build
npm install --registry=https://registry.npmmirror.com

# 数据库
& C:\dev\mysql\bin\mysql.exe -uaistudio -paistudio_pass -P3307 -h127.0.0.1 aistudio -e "show tables;"

# Nginx 配置校验
& C:\dev\nginx\nginx.exe -t -p C:\aistudio\deploy
```

---

## 8. Trae / WorkBuddy 协作约束（防幻觉与防改乱）

* ❌ 不要生成 `docker-compose.yml` 或要求通过容器启动 MySQL/Redis/Nginx；所有运行与联调默认基于 Windows 本地已安装服务。
* ❌ 不要把 API Key 或密钥写死在代码、脚本或前端环境变量里（统一读 `.env` / 系统环境变量）。
* ❌ 不要在 Agent 上下文中传递图片/视频 Base64，只传内部 URL 或 `asset_id`。
* ❌ **分步小改动**：每次任务只修改当前需求直接相关的文件，严禁顺手重构无关模块；涉及前后端多文件联动时，先输出修改清单与简短计划，再动手写代码。
* ❌ 不要吞掉错误日志；上游报错必须记录 `provider_request_id` 与原始错误摘要。
