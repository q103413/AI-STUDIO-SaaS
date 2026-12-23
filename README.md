# AI Studio Workbench

AI Studio 把图像、动效、文案、分镜、拼贴和三维预览放在一个创作工作区里。前端使用 Vue 3 和 TypeScript，服务端使用 Go、MySQL、Redis 与 FFmpeg。Windows 开发环境可原生运行，生产环境见 [部署手册](docs/DEPLOY.md)。

![AI Studio 创作首页](docs/images/studios/home.jpg)

**[创作指南与演示路线](docs/CREATIVE_STUDIOS.md)**　·　[本地演示](http://127.0.0.1:5173/#demo)　·　[光影实验室](http://127.0.0.1:5173/#motion)　·　[灵感拼贴](http://127.0.0.1:5173/#board)　·　[3D 模型工坊](http://127.0.0.1:5173/#models)

| 本版工具 | 能做什么 |
| --- | --- |
| [演示模式](http://127.0.0.1:5173/#tour) | 依次展示相机拆解、数字人、工作流、调色和短剧，支持暂停、跳转与接管 |
| [数字人工作室](http://127.0.0.1:5173/#host) | 三款插画主播、中文旁白、导入录音、音量联动口型、横竖屏 WebM 录制 |
| [视频剪辑台](http://127.0.0.1:5173/#cut) | 图片和视频片段排序、首尾帧叠化、字幕、运镜、调色与无声 WebM |
| [产品摄影棚](http://127.0.0.1:5173/#photo) | 直接拍摄六款 3D 模型或上传商品图，纯色抠图，四尺寸 PNG 打包 |
| [模型竞技场](http://127.0.0.1:5173/#arena) | 对照风格样片，比较同一提示词的不同模型历史结果，支持收藏与个人投票 |
| [短剧创作](http://127.0.0.1:5173/#drama) | 按句拆镜、设定角色与场景、逐镜编辑，衔接导演台和剪辑台 |
| [行业方案](http://127.0.0.1:5173/#cases) | 从八个行业案例带入对应文案、商品或分镜 |
| 光影实验室 | 实时调整三维曲面、镜头与配色，分享可编辑参数，输出 PNG 和逐帧编码的无声 WebM |
| 灵感拼贴 | 在六种版式中组合图片、裁切、取色、换位，导出长边 1920 像素的 PNG |
| 作品库 | 比较两幅图片，带入画布，管理当前浏览器中主动保存的拼贴和动效 |
| 访客空间 | 体验本地图像构图、粒子视频与文案提纲，使用演示模板，无需填写模型密钥 |

访客工作台的临时任务在刷新后清空。本机作品按站点和账号保存在 IndexedDB，清除站点数据前请下载。真实模型和账号任务沿用服务端权限、积分与队列。

> 开发交接见 [项目记忆](docs/PROJECT_MEMORY.md)，前端当前行为以[创作指南](docs/CREATIVE_STUDIOS.md)为准。
> 改代码前另读 [`AGENTS.md`](AGENTS.md)：权限 / 积分 / 状态机铁律与前端视觉规范。

## 本地启动

首次运行时，按 `.env.example` 准备工作区根目录的 `.env`，配置可用的 MySQL、Redis 和 FFmpeg。先在 `backend` 目录执行 `go run ./cmd/server`，再从 `frontend` 目录执行 `npm ci` 和 `npm run dev`。浏览器打开 <http://127.0.0.1:5173/>。已有数据库无需导入快照。

### 示例环境的一键启动

下面的脚本沿用原部署机的固定路径。目录或端口不同时先核对脚本。

```powershell
powershell -ExecutionPolicy Bypass -File C:\aistudio\scripts\start-all.ps1
```

> ⚠ `start-all.ps1` 在 **PowerShell 5.1** 下会因 Redis `--save ''` 空参数报错（`Cannot validate argument on parameter 'ArgumentList'`）。若遇到，用下面的手动三连替代：

```powershell
$env:Path = 'C:\dev\nodejs;C:\dev\ffmpeg\bin;C:\dev\mysql\bin;' + $env:Path
Start-Process -FilePath 'C:\aistudio\tools\redis\redis-8.12.2\redis-server.exe' -ArgumentList '--port','6379' -WorkingDirectory 'C:\aistudio\tools\redis\redis-8.12.2' -WindowStyle Hidden
Start-Process -FilePath 'C:\aistudio\backend\bin\ai-studio-server.exe' -WorkingDirectory 'C:\aistudio\backend' -WindowStyle Hidden -RedirectStandardOutput 'C:\aistudio\logs\backend.out.log' -RedirectStandardError 'C:\aistudio\logs\backend.err.log'
Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npm.cmd run dev' -WorkingDirectory 'C:\aistudio\frontend' -WindowStyle Hidden -RedirectStandardOutput 'C:\aistudio\logs\frontend.out.log' -RedirectStandardError 'C:\aistudio\logs\frontend.err.log'
```

脚本会依次确认 MySQL 服务、Redis、后端(8080)、前端(5173)，就绪后打开 <http://127.0.0.1:5173>。

| 脚本 | 作用 |
| --- | --- |
| `scripts\start-all.ps1` | 全部拉起来；`-BackendOnly` / `-FrontendOnly` 可只起一半 |
| `scripts\dev-backend.ps1` | 编译并前台运行后端（看实时日志） |
| `scripts\dev-frontend.ps1` | Vite 开发服务器（热更新） |
| `scripts\stop-all.ps1` | 停掉 8080 / 5173 上的进程，不动 MySQL 服务 |

## 本机已装的运行时

| 组件 | 路径 | 说明 |
| --- | --- | --- |
| Go | `C:\Program Files\Go\bin\go.exe` | 1.23.4，构建后端 |
| Node.js / npm | `C:\dev\nodejs` | v22.24.0 / npm 10.9.9 |
| MySQL | `C:\dev\mysql`（服务 `MySQL-AIStudio`，端口 **3307**） | 独立实例，避开机器上既有的 MySQL80(3306) |
| Redis | `C:\aistudio\tools\redis\redis-8.12.2` | 127.0.0.1:6379 |
| FFmpeg / ffprobe | `C:\dev\ffmpeg\bin` | 视频合成、抽帧封面 |
| Nginx | `C:\dev\nginx` | 可选，生产部署用 `deploy\nginx.conf` |

> 机器 PATH 已包含上述目录；`start-all.ps1` 内部也会补齐，无需手动设置。

## 目录结构

```
C:\aistudio
├─ backend\            Go 后端
│  ├─ cmd\server\      入口
│  ├─ internal\
│  │  ├─ adapters\     厂商适配器：mock / openai / ark / kling / comfyui / llm（文档）
│  │  ├─ queue\        Redis 队列 + Worker
│  │  ├─ sse\          SSE 事件中心（job.created / job.updated / asset.created）
│  │  ├─ api\          HTTP 路由与处理器
│  │  └─ db\           连接、schema、迁移
│  ├─ migrations\
│  ├─ bin\ai-studio-server.exe   本机构建产物，不入库
│  └─ storage\                   运行时生成的素材和作品，不入库
├─ frontend\           Vue 3 + TS + Pinia + Tailwind 深色工作台
│  ├─ src\{views,components,stores,api,types,data,labs}
│  │  └─ data\scenarios.ts  场景模板库（8 场景 / 27 条模板）
│  ├─ public\{heroes,thumbs,splats}  主视觉、模板预览和三维示例
│  └─ dist\                   npm run build 生成的静态文件，不入库
├─ scripts\            启动/停止脚本
├─ deploy\             nginx.conf 生产反代 + seed-data.sql 数据库快照
├─ docs\PROJECT_MEMORY.md   全量交接文档
└─ tools\              本地运行时（mysql/redis/nginx/ffmpeg 1.3GB 不入库，见 tools/README.md）
```

### 仓库里有什么

仓库包含源码、锁文件、内置视觉资源与部署脚本。`frontend/dist`、后端可执行文件、依赖目录、业务存储和环境密钥均不入库。更新依赖后请使用锁文件重装并重新构建。

## 配置三方模型

编辑 `C:\aistudio\.env`，填好对应厂商后**重启后端**：

```ini
ARK_API_KEY=...            # 火山方舟：Seedream 出图 / Seedance 出视频
OPENAI_API_KEY=...         # OpenAI Images 协议，也可指向兼容中转网关（改 OPENAI_BASE_URL）
KLING_ACCESS_KEY=...       # 可灵，AK/SK 走 HS256 JWT
KLING_SECRET_KEY=...
COMFYUI_BASE_URL=http://127.0.0.1:8188   # 自建 ComfyUI，需自己先启动
LLM_API_KEY=...            # 文档生成（任何 OpenAI Chat Completions 兼容网关）
LLM_BASE_URL=https://api.openai.com/v1   # 换成中转网关地址即可
LLM_MODEL=gpt-4o-mini      # 换成网关支持的模型名
MOCK_ENABLED=true          # 本地模拟引擎，建议保持开启

AUTH_SECRET=换成随机长串     # 登录令牌签名密钥，生产必改
AUTH_TOKEN_TTL_HOURS=168   # 令牌有效期（小时）
SIGNUP_BONUS_POINTS=300    # 新用户注册赠送积分
```

未配 Key 的厂商在界面里会标「未配 Key」，提交会被后端拒绝并给出提示；其他厂商不受影响。
文档任务的 Key 回落顺序是 `LLM_API_KEY → OPENAI_API_KEY`、`LLM_BASE_URL → OPENAI_BASE_URL`，只配 OpenAI 一套也能直接跑文档。

## 数据库

库 `aistudio`、应用账号 `aistudio / aistudio_pass`、端口 3307，凭据同时写在 `C:\dev\mysql\credentials.txt`。
后端启动时按 `AUTO_MIGRATE=true` 自动建表，种子数据注册 11 个模型（Seedream 4.0、Seedance 1.0 Pro、GPT-Image-1、FLUX 1.1 Pro、可灵图像/视频、ComfyUI、文档生成 LLM、本地模拟图像/视频/文档）。

需要重建空库时：

```powershell
& C:\dev\mysql\bin\mysql.exe -uroot -p'Root@123456' -P3307 -h127.0.0.1 -e "DROP DATABASE IF EXISTS aistudio; CREATE DATABASE aistudio CHARACTER SET utf8mb4;"
# 然后重启后端，自动建表 + 写种子
```

### 数据快照 `deploy\seed-data.sql`

仓库里带了一份导出好的库快照（结构 + 数据，7 张表 59 行：用户 3、项目 4、任务 12、资产 10、积分流水 13、模型 11、配置 6），换机器想直接拥有现成的账号和任务记录时用它，不用等 seed 重新生成：

```powershell
& C:\dev\mysql\bin\mysql.exe --user=aistudio --password=aistudio_pass --port=3307 --host=127.0.0.1 aistudio -e "source C:/aistudio/deploy/seed-data.sql"
```

脚本内含 `DROP TABLE IF EXISTS`，会覆盖同名表；导入后 `demo / demo123456`（admin，2285 积分）、`visual`（295）、`tester281`（300）都能直接登录。注意只恢复了数据库，`backend\storage` 里的图片/视频文件不在仓库内，资产卡片会有元数据但打不开原文件。（快照即当前运行库状态：demo 已扣掉第 6、7 轮验收时用本地模拟引擎生成 2 张图各 5 分的消耗，任务与资产仍在。）

## 创作首页与导航

打开站点即可体验首页。访客点击「试用示例」预览当前素材，也可以输入自己的想法、拖入一张参考图，选择比例和风格后点击「开始体验」。图片进行本机构图与滤镜处理，视频生成无声粒子动效，文案按输入整理成提纲。需要账号功能时，点击右上角「登录」或访问 [#login](http://127.0.0.1:5173/#login)。登录用户的首页创作会进入工作台，确认后再提交任务。

- 首页顶栏直接展示十二个入口，支持悬停预览、拖动排序和紧凑导航。默认将 3D 模型、导演台、3D 世界、创作工作流排在最前。手机端分三行展示。进入工作区后，可从顶栏直接切换九个专业工具，当前工具会高亮。七组主视觉支持暂停和手动切换，点击作品名打开模板。[手机预览](docs/images/studios/home-mobile.jpg)
- 「精选体验」支持直接切换六个 3D 模型、旋转、拆解、换色，并把当前效果带入模型工坊。光影卡片可直接打开「引力结」。[精选体验截图](docs/images/studios/featured.jpg)
- 「模型中心」按当前空间的实际配置列出能力和积分，支持最多四项对比。「风格试色」用滑杆比较原图与本地滤镜。
- 「灵感发现」提供 27 个模板，可按类型、主题和关键字筛选。点击「分享模板」复制原模板链接。「本机热门」根据当前浏览器的预览记录排序。[灵感发现截图](docs/images/studios/discover.jpg)

在首页或带工具栏的页面使用 Ctrl / Cmd + K 搜索或固定常用工具。工作台内同一快捷键打开任务与模型命令面板。首页传入的模板与再次创作参数由工作台初始化后消费。

## 专业创作工作台（第 9 轮升级）

图片 / 视频生成界面升级为专业级 AI 创作工作站（纯前端，后端 API 与任务状态机零改动）：

- **统一工作台**：左右栏可折叠（桌面端收起按钮 + 工具条「展开」）、全屏模式、生成历史抽屉（右侧滑出、倒序、点成功项可预览）。
- **任务卡三件套**：任务 ID（短 8 位，点击复制完整 ID）+ 复制提示词 + 收藏（本机 `localStorage`，工具条「收藏」筛选）。
- **高级参数**：模型能力 `capabilities.params` 动态渲染，不同模型只显示它真正支持的参数；进度用后端真实 `job.progress`，不伪造百分比。
- **Agent 分镜编辑器**：每个分镜含序号 / 画面预览占位 / 描述 / 时长 / 状态，支持上移 / 下移 / 删除 / 添加镜头，时长可编辑；提交仍逐镜头各建一个任务（`parent_job_id` 关联）。
- **不做死参数**：后端不支持的 `seed`（非 ComfyUI）、镜头运动 `motion`、`生成变体` 不前端硬造，避免出现"填了没用"的假参数。

## Agent Studio · 可视化智能创作工作流（第 10 轮）

顶栏「Agent Studio」进入，用 Vue Flow 搭可视化节点工作流（纯前端 + 本机 `localStorage`，后端 API 与任务状态机零改动）：

- **节点画布**：Start / Input / Prompt / LLM / Agent / 图像生成 / 视频生成 / 文档生成 / Output 共 9 种节点，支持拖拽、连线、缩放、平移、多选、删除、复制、撤销重做、BFS 自动布局、保存工作流。
- **Agent 智能规划**：一句话需求（如「帮我制作一套高端汽车品牌宣传素材」）自动拆成「需求输入 → 提示词 → 图像/视频/文档生成 → 输出」节点图。
- **右侧属性面板 + 底部执行面板**：点节点看参数（模型 / 提示词 / 需求描述 / 能力标注），运行时底部实时日志 + 状态 + 耗时。
- **诚实执行**：只有图像 / 视频 / 文档三类节点真实调 `POST /api/jobs` + SSE 追踪真实状态（不伪造进度）；LLM / Agent 是「后端未接」的编排占位节点，运行会明确标失败而非假装成功；Start/Input/Prompt/Output 是纯前端逻辑节点。
- **预留接口边界**：工作流 JSON 结构即未来 Go 后端工作流引擎的落库契约，右上「复制工作流 JSON」可直接导出。

## Creative Gallery · 数字资产管理中心（第 10 轮）

顶栏「画廊」进入，作品与素材一站式管理（数据全部来自真实接口，保留用户数据隔离）：

- **作品画廊**：Masonry 瀑布流（图片 / 视频 / 文档），支持 全部 / 图片 / 视频 / 文档 / 收藏 / 最近生成 筛选 + 关键词 / 模型搜索；卡片 hover 显示标题 / 模型 / 时间 / 收藏。
- **作品详情抽屉**：高清预览、原始提示词、模型、生成参数、关联资产、下载 / 收藏 / 复制提示词 / 再次创作 / 删除关联资产。
- **素材资产**：上传（图片 / 视频 / 文档）、分类 tag（参考 / 输出 / 角色 / 场景 / 风格 / 素材）、搜索、批量选择、批量删除。

## 最终 UI/UX 质量验收（第 11 轮）

对全部 16 个页面/区域做了最终视觉与交互打磨（详见 [`docs/QA_REPORT_R11.md`](docs/QA_REPORT_R11.md)），本轮不新增功能、只修性能：

- **验收结论**：16 页全部通过，六档视口（1920 / 1440 / 1366 / 1024 / 768×1024 / 390×844）零横向溢出；异常状态（Loading / Skeleton / Empty / Error / Success / Disabled + Queued / Processing / Failed / Cancelled / Retrying / Blocked）全覆盖。
- **视频懒加载**：素材网格缩略视频加 `preload="metadata"` + 封面，首屏不再白拉全量视频。
- **视图按需加载**：Agent Studio / 画廊 / 管理后台改 `defineAsyncComponent` 代码分割，首屏主包 647 kB → 313 kB（-52%）。

## 3D Model Studio · 产品展示与结构拆解

从首页选择「3D 模型」，或直接打开[本地模型工坊](http://127.0.0.1:5173/#models)。无需登录，六个案例由 Three.js 在浏览器内绘制，无需下载外部模型。

![复古相机、案例缩略图和影棚设置](docs/images/studios/models.jpg)

- 选中复古相机，点「结构拆解」，移动分离距离滑杆。点「光学镜组」可单独看镜片，点「查看全部」返回原来的展开状态。
- 另外五款案例为跑车、运动鞋、智能手机、三人沙发和现代塔楼。每款有独立的默认配色、推荐视角和 4 至 5 组可查看的部件。
- 切换原材质、哑光、漆面和金属。可从 12 个预设色中选择或自定义主体色，再搭配 4 种布光、5 种背景及曝光调整。
- 可导入本地 GLB、内嵌资源的 GLTF 和 OBJ 网格。导出长边 1920 像素的 PNG，或点「去拼贴」继续排版。

参阅[演示路线、导入限制与测试方法](docs/CREATIVE_STUDIOS.md#3d-模型工坊)。模型用于交互展示，不提供 AI 建模或工程精度校验。

## AI Canvas · 无限画布（第 12 轮）

从顶栏「无限画布」进入基于 Konva 的编辑器。画面编辑在浏览器内完成。

- **无限画布**：滚轮缩放、空格 + 拖拽平移、网格点阵背景、重置视角、导出 PNG。
- **图层体系**：图片拖入/上传、文本添加（双击编辑）、矩形色块，图层面板支持选中 / 隐藏 / 锁定 / 删除 / 上移 / 下移 / 置顶 / 置底。
- **编辑能力**：选中移动、Shift 多选、缩放旋转（Transformer）、Delete 删除、Ctrl+Z/Y 撤销重做、参考图管理（上传 / 列表 / 点击加入画布）。
- **本地画面编辑** 支持在已有图层上拖出选区，应用复古、黑白、虚化或第一张参考图。可沿任一边镜像延伸画面，结果作为独立图层加入撤销记录。
- **按需加载**：konva 隔离成独立 chunk（gzip ~70 kB），首屏主包不受影响。

## Astra 创意助手

从首页「Astra」进入。选择广告脚本、电影分镜或人像布光，填写问题并查看静态示例。聊天记录保存在本机。附件不会送入真实推理服务。

## Multimodal Intelligence Lab · 多模态体验中心（第 12 轮）

顶栏「Lab」或首页「Multimodal Lab」进入，图片 / 视频 / 音频理解体验中心：

- **左上传 / 中预览 / 右分析**：上传图片（缩略图预览）、视频（原生播放器）、音频（Web Audio 波形 + 播放）。
- **时间轴 + 字幕编辑**：对音视频逐条编辑字幕，切换文件时保留各自的字幕并可导出 SRT。图片则支持本地取色、尺寸和大小查看。
- **AI 分析结果**：图片理解 / 视频理解 / 镜头与场景识别 / 视频摘要 / 语音转录展示；当前未接入，展示明确标注的演示数据，真实分析需配置多模态模型 API。
- **零依赖**：原生 `<video>/<audio>` + Canvas 自写波形与时间轴，独立 chunk 仅 gzip ~6 kB。

## AI Director · AI 导演工作站（第 12 轮）

顶栏「Director」或首页「AI Director」进入，升级 Agent 分镜为专业 AI 导演工作站：

- **一段创意 → 十项导演产出**：创意分析、故事大纲、场景设计、镜头拆解、分镜画面、镜头运动、镜头时长、旁白、背景音乐建议、视频生成计划。
- **真实 AI 分镜**：镜头拆解 / 分镜画面 / 镜头时长保留现有 `/api/agent/plan` 能力，由后端真实生成。
- **专业面板**：Storyboard 分镜故事板、Shot List 镜头清单、Timeline 时间轴、Scene Manager 场景管理、Character Reference 角色参考、Camera Movement 镜头运动（11 种参考）、Prompt Editor 提示词编辑器。
- **诚实演示编排**：创意分析 / 故事大纲 / 场景 / 角色 / 镜头运动 / 旁白 / 背景音乐 / 生成计划等导演级内容后端暂未返回，前端组织成可编辑的「演示编排」（黄色徽章明确标注），绝不伪装 AI 生成；未实现角色一致性等复杂能力，仅提供可交互演示原型。
- **零依赖**：复用 lucide 图标 + Tailwind，独立 chunk gzip ~10 kB。

## 3D World Studio · Gaussian Splatting 查看器（第 12 轮）

顶栏「3D World」或首页「3D World Studio」进入，真实的浏览器端 3D Gaussian Splatting 场景查看器（**本阶段只做真实 3DGS 展示与交互，不做 AI 3D 生成**）：

- **成熟渲染引擎**：`@mkkellogg/gaussian-splats-3d`（MIT，Three.js 版 SuperSplat，作者即 PlayCanvas SuperSplat 作者），不自行编写渲染引擎。
- **支持格式**：上传 `.ply` / `.splat` / `.ksplat`（单文件 ≤ 200 MB，纯本地 blob 解析、不上传服务器）；内置「环形星云」程序化演示场景（30000 splats，真实 Gaussian Splatting 数据）。
- **交互**：鼠标旋转 / 缩放 / 平移、全屏、视角复位、场景切换、收藏、自动旋转、视角预设（斜 45°/正面/俯视/侧面）、高斯点大小调节、渲染质量三档。
- **场景信息**：格式 / 大小 / 高斯点数。
- **性能与安全**：`sharedMemoryForWorkers:false` 规避跨域隔离依赖，移动端 / 无 WebGPU 用 WebGL2 兼容方案，WebGL2 能力检测提示，退出视图 `dispose()` 完整释放 GPU 资源；WebGPU 作为后续可选增强路线。
- 独立 chunk gzip ~73 kB（复用 three 依赖）。

## 场景库与文档生成


界面顶部「场景库」内置 8 个场景、27 条模板，点场景 → 选模板即自动配好**模型 / 比例 / 风格 / 参数 / 提示词**：

| 场景 | 覆盖 |
| --- | --- |
| 🛍️ 电商 | 白底主图、场景种草图、卖点拆解图、详情页文案（文档） |
| 🐾 萌宠 | 治愈写真、拟人变装、宠物短片 |
| 📈 财经 | 行情封面、数据插画、收盘简报（文档） |
| 🎧 音乐 | 专辑封面、MV 氛围镜头、企划案（文档） |
| 🎬 漫剧 | 角色三视图、分镜镜头、本集剧本（文档）、云海来信、赤日远征 |
| 🧑‍🎨 人像 | 氛围写真、职业形象照、国风人像 |
| 🏮 国潮 | 节气海报、品牌主视觉 |
| 📝 文案 | 周报、口播脚本、合同要点、课程大纲（全文档） |

模板数据在 `frontend\src\data\scenarios.ts`，加热新场景只改这个文件（`kind` 决定出图 / 出片 / 出文档）。

### 示例库（标签筛选 + 预览图）

点「全部 27 个示例」或任意场景卡片，打开 `frontend\src\components\ExampleLibrary.vue`：

- **四组标签**：场景（8 个，单选）/ 类型（图像 · 视频 · 文档，单选）/ 风格（电影级光影、日系胶片、3D 渲染、二次元、国潮插画、极简产品图、赛博朋克，可多选）/ 比例（1:1、3:4、4:5、9:16、16:9、21:9，可多选）。组间是「且」，组内多选是「或」；每组都有「全部」重置，右上角还能按标题 / 标签搜索。
- **每张卡都有预览**：图像和视频模板配有预览图（`frontend\public\thumbs\<场景id>-<序号>.jpg`，640×480，构建时原样拷进 `dist\thumbs\`）；视频卡带播放角标与比例角标。8 条纯文档模板用 **HTML 小样卡**（真实标题 + MD 徽标 + 灰条正文）代替照片，避免 AI 生成中文乱码。
- **一张卡 = 一套参数**：点卡片即套用，自动切到该条的 `kind` 对应模型（未配 Key 回落到本地模拟）、比例、风格与提示词，卡片下方 `#标签` 来自模板的 `tags` 字段，也是搜索的命中范围。
- **收藏**：卡片右上角 ☆ 收藏（存在本机浏览器 `localStorage`），头部「收藏 N」按钮一键切「只看收藏」。
- **手气不错**：头部按钮从当前筛选结果里随机挑一条直接套用，不知道做什么时交给骰子。

新增模板时在 `scenarios.ts` 里补 `tags: string[]`（2–4 个语义标签）与可选 `thumb`；预览图按 `<场景id>-<序号>.jpg` 放进 `public\thumbs\` 即可自动出现在库里（序号 = 该场景内模板顺序）。

### 界面特效与快捷键

- **命令面板 `Ctrl + K`**（顶栏也有按钮）：场景切换（8 个）/ 快捷操作（打开示例库、手气不错、聚焦提示词、切换自由创作·Agent 分镜、新建项目、刷新全部、充值流水、进管理后台）/ 模型切换，↑↓ 选择、Enter 执行、Esc 关闭，输入即过滤。
- **全屏灯箱**：任务画布和资产库里的图片 / 视频点一下就放大；← → 切换、空格或点击缩放、Esc 关闭，底部可「用作参考 / 下载 / 复制链接 / 原图」并带缩略图胶片条。
- **提示词助手**（输入框上方）：`示例`（下拉展示当前类型的示例句库，点一下填入）、`灵感`（随机填入一条场景化提示词）、`润色`（本地规则补全画质 / 风格 / 结构关键词并前置所选风格）、`历史`（最近 10 条，存在本机浏览器，可清空）、`清空`（一键清空提示词 / 负向词 / 风格）；右下角 `n/1000` 字数统计；聚焦或拖入图片时整块发光。
- **画布工具条**：类型筛选 + 关键词搜索（提示词 / 模型 / 类型）+ `最新 / 最早` 排序 + `收藏`（只看收藏 + 计数）+ `生成历史`（右侧抽屉）+ `全屏` + 生成中 / 排队 / 条数统计；画布往下滚会出现「回到顶部」按钮。
- **实时提醒**：任务完成 / 失败 / 取消时右下角弹出带进度条的通知（不用一直盯着画布）；积分余额变化时数字滚动并在顶栏闪一下。
- **其他快捷键**：`Ctrl + Enter` 提交生成；非输入状态下按 `/` 直接聚焦提示词框。
- **视觉**：极光 + 点阵背景、渐变流光标题与主按钮、主视觉扫光与漂浮光点、logo 旋转光环、卡片 hover 上浮与光晕、顶栏底部流动光带；系统开启「减少动态效果」时循环动画自动关闭。

### 留存与成长（本机统计，纯前端）

- **每日欢迎横幅**：登录后中栏顶部每天首次显示，按账号 + 日期记住「今天已看」；按时段问候 + 一句场景化建议 + 三个快捷入口（手气不错 / 来点灵感 / 逛示例库），可一键关闭。
- **我的创作与成就**：顶栏头像菜单和命令面板（`Ctrl+K` → 搜「成就」）都能打开成就墙。展示 4 项创作统计（累计生成 / 探索场景 / 收藏示例 / 已解锁成就）和 8 个成就徽章（生成 1/10/25、场景 3/6、收藏 1/5、灵感 1），达标实时弹「解锁成就」通知，未解锁的显示进度条。
- **成长有迹可循**：生成、切场景、用灵感、收藏示例都会自动计入本机统计（存在浏览器 `localStorage`，按账号隔离，换设备/清缓存会重置）。空画布时给出「手气不错 / 逛示例库 / 来点灵感」三个引导卡，第一次创作不迷路。

### 主视觉与素材

首页和登录页使用 `components/home/Showreel.vue`。内置主视觉位于 `frontend/public/heroes`。光影、拼贴、导出和本地存储位于 `frontend/src/labs`。三维场景位于 `frontend/public/splats`，包括星环和星云示例。

**文档任务**（`task_type=doc`）走 `POST /api/jobs`，`mode=doc`（兼容 `t2d`）、`model_id=llm-doc|mock-doc`，`params` 支持 `format(markdown|outline)`、`length(short|standard|long)`、`tone`、`audience`。产物是 `.md`，任务卡里会直接渲染标题 / 分节 / 表格并给出「打开 / 下载 / 复制全文」。没配 `LLM_API_KEY` 时用「本地模拟 · 文档引擎」即可跑通整条链路。

## 账号、登录与积分

使用真实账号任务时需要登录。账号存在 MySQL 的 `ai_users` 表，密码用 bcrypt(cost 10) 存储，登录态是 HMAC-SHA256 无状态令牌（默认 7 天）。

| 项 | 值 |
| --- | --- |
| 演示账号 | `demo` / `demo123456`（用户 ID 固定 `local-user`，承接加鉴权之前的历史项目与任务） |
| 注册赠送 | 300 积分（`SIGNUP_BONUS_POINTS` 可改） |
| 令牌密钥 | `.env` 的 `AUTH_SECRET`，改完所有旧令牌立即失效 |
| 令牌有效期 | `AUTH_TOKEN_TTL_HOURS`，默认 168 小时 |

**积分怎么扣**：提交任务时按模型单价预扣，任务失败 / 审核拦截 / 取消会**自动全额退还**（幂等，一条 consume 只退一次），退还通过 SSE `points.updated` 实时刷新顶栏余额。余额不足时接口返回 `402 + code=insufficient_points`，前端会弹出充值面板。

| 模型 | 每次扣积分 |
| --- | --- |
| Seedream 4.0 / GPT-Image-1 / FLUX 1.1 / 可灵图像 | 20 / 35 / 28 / 25（`n>1` 按张数乘） |
| Seedance 1.0 Pro / 可灵视频 | 350 / 400 |
| 文档 LLM | 2 |
| ComfyUI（自建算力） | 0，免费 |
| 本地模拟 图像 / 视频 / 文档 | 5 / 15 / 3（演示价，便于验收扣费链路） |

充值套餐（100 积分 ≈ ¥1）：体验包 1000/¥9.9、创作包 5000/¥45、工作室 20000/¥168。**本地是模拟支付**：点「购买」直接到账，不产生真实扣款；接真实支付时把 `POST /api/points/recharge` 换成下单 + 回调即可，`store.AdjustPoints` 已经是原子的加/减积分实现。

## 管理后台

顶栏头像菜单里点「管理后台」（只有 `role=admin` 能看到），左侧五个子页，`返回创作工作台` 回到原来的创作界面。

| 子页 | 能做什么 |
| --- | --- |
| 数据概览 | 用户 / 任务 / 成功失败 / 积分余额与消耗、近 7 天任务柱状图、模型用量 Top5、最近注册 |
| 用户管理 | 搜索（用户名 / 昵称 / 邮箱）、按角色与状态筛选、分页；行内调积分、重置密码、设/撤管理员、停用/恢复、删除（级联删项目·任务·资产·流水）；点账号看详情抽屉（资料编辑 + 最近流水 + 最近任务） |
| 积分流水 | 全站账单，按类型（消费 / 充值 / 退还 / 注册赠送 / 后台调整）与关键词筛选 |
| 模型与定价 | 每个模型单独启用停用、改展示名、描述、单价（元）、排序，行内保存；显示厂商是否已配 Key |
| 系统配置 | 站点名、首页公告、开放注册开关、注册赠送积分、令牌有效期、充值套餐（最多 8 档）编辑；下半部分是只读运行环境与三方 Key 配置状态 |

**写在数据库里**：配置存 `ai_settings`（key/value），改完立即生效，不需要重启；`seed` 只补缺失的模型，**不会覆盖**后台改过的名称 / 单价 / 启用状态。

**管理员从哪来**：种子会把演示账号 `demo` 提为管理员（已存在也升级），注册用户默认是普通创作者；在用户管理里可以把任意账号设为管理员。

**安全兜底**：不能停用 / 删除自己，不能把最后一个管理员降级或删除；停用后该账号的令牌立即 403「账号已停用」；删除账号在一个事务里连带清理 assets → jobs → projects → point_logs。

**公开配置**：`GET /api/settings/public` 只回站点名、公告、是否开放注册、注册赠送积分，供登录页与工作台公告条使用；关闭注册后 `POST /api/auth/register` 直接 403。

## 主要接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/health` | MySQL / Redis / FFmpeg 状态（公开） |
| GET | `/api/providers`、`/api/models` | 厂商就绪度、模型与 capabilities（含 `points_cost`，公开） |
| POST | `/api/auth/register`、`/api/auth/login`、`/api/auth/logout` | 注册 / 登录 / 退出 |
| GET | `/api/auth/me` | 当前用户 |
| GET | `/api/points/summary`、`/logs`、`/packages` | 余额、积分流水、充值套餐 |
| POST | `/api/points/recharge` | 模拟充值 `{package_id}` |
| CRUD | `/api/projects` | 项目（工作区，按登录用户隔离） |
| GET/POST | `/api/jobs` | 任务列表 / 提交生成（预扣积分，402 不足） |
| POST | `/api/jobs/{id}/cancel`、`/retry` | 取消（幂等，自动退还）/ 重试（新 ID，重新扣费） |
| GET/POST/DELETE | `/api/assets` | 资产库与上传（按用户隔离） |
| POST | `/api/agent/plan` | Agent 分镜拆解 |
| GET | `/api/events` | SSE 实时事件（`?token=` 传令牌） |
| GET | `/api/settings/public` | 公开站点配置（站点名 / 公告 / 是否开放注册 / 赠送积分） |
| GET | `/api/admin/overview` | 后台概览统计 |
| GET/PATCH/DELETE | `/api/admin/users`、`/api/admin/users/{id}` | 用户列表（q/status/role/分页）、详情、改资料·角色·状态、删号 |
| POST | `/api/admin/users/{id}/points`、`/password` | 后台调积分（`delta` + `reason`）、重置密码 |
| GET | `/api/admin/logs` | 全站积分流水（kind / q / 分页） |
| GET/PATCH | `/api/admin/models`、`/api/admin/models/{id}` | 模型列表（含停用）、改启用·名称·描述·单价·排序 |
| GET/PUT | `/api/admin/settings` | 系统配置读写（含只读 env 与 `auth_secret` 掩码） |
| GET | `/media/*` | 生成结果与上传素材静态文件 |

除公开接口外都需要 `Authorization: Bearer <token>`；越权访问别人的项目 / 任务 / 资产返回 403，非管理员访问 `/api/admin/*` 返回 403「需要管理员权限」。

## 常见问题

- **端口被占**：`start-all.ps1` 会先探测；8080/5173 已监听就跳过，不会重复启动。
- **后端起来了但页面 0 个模型**：多是浏览器缓存了旧包，`Ctrl+R` 强刷；仍异常就看后端窗口的数据库连接日志。
- **视频任务没有封面**：检查 `ffmpeg` 是否在 PATH（`ffmpeg -version`），`/api/health` 的 ffmpeg 应为 ok。
- **想换端口**：改 `.env` 的 `APP_PORT` 后同步 `frontend\vite.config.ts` 的代理目标。
- **生产部署**：`npm run build` 后把 `frontend\dist` 交给 `deploy\nginx.conf` 反代，SSE 的 `proxy_buffering off` 必须保留。

## 开发约定

- 后端分层：`api`（HTTP）→ `store`（SQL）→ `adapters`（厂商）→ `queue/worker`（异步）→ `sse`（推送），业务逻辑不要写进 handler。
- 新增厂商：实现 `internal/adapters.Adapter` 的 `Submit / Poll / Cancel`，在 `adapters.New` 注册，再往 `seed` 加模型即可，前端无需改代码。
- 状态机用 `UPDATE ... WHERE status IN (...)` 做乐观锁，禁止在应用层读出再写回。
- 前端所有请求走 `src/api/index.ts`，状态放 Pinia store，组件不直接 fetch。
