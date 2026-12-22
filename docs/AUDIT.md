# AI Studio Workbench · 项目审计报告（第 12 轮收尾）

> 审计时间：2026-12-22
> 审计范围：公开仓库（Gitee `ForGlory/ai-studio` master）安全审计、技术合规、依赖许可、现状盘点。
> 对应需求：第十二部分（导航/统一设计）、第十三部分（技术要求）、第十四部分（安全与数据保护）、第十五部分（分阶段实施）。

---

## 一、结论摘要

项目整体结构健康，前端无服务端密钥泄漏、`.env` 从未入库、日志/上传目录被忽略、依赖全部宽松许可证。但存在 **1 项高危**、**3 项中危** 需要在本轮修复，否则公开仓库会持续暴露用户生成内容与本地凭据。

| 等级 | 数量 | 概要 |
| --- | --- | --- |
| 🔴 高危 | 1 | 用户生成内容（图片/视频/文档）被 git 追踪 |
| 🟠 中危 | 3 | 可执行文件入库 / `.env.example` 明文本地凭据 / seed 明文 demo 密码 |
| 🟡 低危 | 1 | `frontend/dist/` 构建产物入库（既有决策） |
| 🟢 良好 | 6 | `.env` 未入库、dist 无密钥、日志/上传忽略、依赖许可宽松等 |

---

## 二、安全审计明细

### 1. 敏感文件是否进入 Git（第十四部分核心检查）

| 检查项 | 结果 | 说明 |
| --- | --- | --- |
| API Key / 三方 Key | 🟢 未泄露 | `.env.example` 中 ARK/OpenAI/可灵/LLM 的 Key 全为空占位 |
| `.env` | 🟢 未入库 | `git log --all -- '.env'` 为空，`.env` 从未被提交 |
| 数据库文件 | 🟢 无真实库文件 | 仅 `schema.sql`（结构）+ `migrations/*.sql`（迁移）+ `seed-data.sql`（种子） |
| 用户上传 / 生成内容 | 🔴 **已泄露** | `backend/storage/out/` 下 **12 个文件**（4 png + 3 jpg + 3 mp4 + 2 md）被 git 追踪 |
| 日志 | 🟢 已忽略 | `.gitignore` 含 `logs/`、`*.log`，仓库无日志文件 |
| 可执行文件 | 🟠 **已入库** | `backend/bin/ai-studio-server.exe` 被追踪 |
| 前端服务端密钥 | 🟢 未打包 | `frontend/dist/assets/*.js` 全文搜索无 `sk-`/`AKIA`/`api_key=` 模式 |

### 2. 高危：用户生成内容入库（需立即修复）

- **文件**：`backend/storage/out/2026-12/*.{png,jpg,mp4,md}`（共 12 个，均为 demo 账号测试生成的作品）。
- **原因**：这些文件在 `.gitignore` 的 `storage/` 规则生效前被 `git add` 追踪；`.gitignore` 不影响已追踪文件。
- **风险**：公开仓库任何人克隆后都能拿到全部历史生成内容，违背「不将用户上传/生成内容未经授权公开」。
- **修复**：`git rm -r --cached backend/storage`（只从索引移除、保留本地文件），并确认 `.gitignore` 的 `storage/` 规则覆盖 `backend/storage/`。**历史提交中已存在的 blob 需另行处理（见第七节）**。

### 3. 中危项

| 项 | 位置 | 风险 | 建议 |
| --- | --- | --- | --- |
| 可执行文件 | `backend/bin/ai-studio-server.exe` | 体积大 + 平台绑定 + 版本难追踪 | `.gitignore` 加 `backend/bin/`，`git rm --cached` |
| 明文本地凭据 | `.env.example` 的 `MYSQL_DSN=aistudio:aistudio_pass`、`AUTH_SECRET=ai-studio-local-dev-secret-change-me` | 本地开发默认值公开可见 | 保留 dev 默认值但文档强标注「生产必须改」；AUTH_SECRET 改占位符提示 |
| 明文 demo 密码 | `deploy/seed-data.sql` 第 15 行 `-- 账号（密码都是 demo123456）：demo/admin` + bcrypt hash | 演示管理员账号密码公开 | 演示项目可接受，但需文档标注「生产不部署 demo 账号」 |

### 4. 低危项

- **`frontend/dist/` 入库**：构建产物（含 hash 文件名）入库。既有决策（便于无构建环境直接部署），但每次构建产生大量 diff。建议后续评估改为「打包交付 zip + git 不追踪 dist」。

---

## 三、技术合规检查（第十三部分对照）

| 要求 | 现状 | 结论 |
| --- | --- | --- |
| Vue 3 + TypeScript | `vue@3.5` + `vue-tsc` typecheck | ✅ 满足 |
| Pinia | `stores/*.ts` 全部 defineStore | ✅ 满足 |
| 保留现有 API 封装 | `src/api/index.ts` 统一 request，组件不直接 fetch | ✅ 满足 |
| 保留现有路由体系 | 无 vue-router，`ui.view` 十一视图切换 | ✅ 满足（继续沿用，不引入路由） |
| 不随意增加依赖 | 第 12 轮新增 5 个：three/konva/marked/highlight.js/@types/three | ✅ 均为必要 |
| 新依赖许可证 | 见第四节，全宽松许可 | ✅ 无污染 |
| 3D GPU 资源释放 | ModelViewer 需在 12.3/12.10 轮复核 dispose | ⚠️ 待验证 |
| 大文件上传限制 | 前端 3D/媒体上传暂无大小上限 | ⚠️ 12.3/12.10 轮补充 |
| 动态导入拆分大型 3D 页面 | `App.vue` defineAsyncComponent 按需加载 | ✅ 已满足 |
| WebGL2 兼容方案 | 3D Model Studio 用 WebGLRenderer（自动 WebGL2） | ✅ 已满足 |
| WebGPU 可选增强 | 未启用（保留后续） | ⏸️ 可选 |
| prefers-reduced-motion | 未统一处理 | ⚠️ 12.10 轮统一 |
| 不影响已有工作台性能 | 首屏主包 319.88 kB，重型视图全按需加载 | ✅ 满足 |

---

## 四、依赖审计（许可证）

前端运行时依赖许可证一览：

| 依赖 | 版本 | 许可证 | 兼容性 |
| --- | --- | --- | --- |
| vue | 3.5.13 | MIT | ✅ |
| pinia | 2.3.0 | MIT | ✅ |
| @vue-flow/core (+background/controls/minimap) | 1.48.x | MIT | ✅ |
| three | 0.188.0 | MIT | ✅ |
| konva | 10.14.0 | MIT | ✅ |
| marked | 18.4.4 | MIT | ✅ |
| highlight.js | 11.13.0 | BSD-3-Clause | ✅ |
| lucide-vue-next | 0.468.0 | ISC | ✅ |

结论：全部为 MIT / ISC / BSD-3-Clause / Apache-2.0 宽松许可证，**无 GPL / AGPL 传染风险**，可安全用于闭源或开源分发。

---

## 五、现状盘点（对照第十五部分实施顺序）

第 12 轮已提前完成 5 个模块，剩余 5 个阶段待推进：

| 阶段 | 模块 | 状态 |
| --- | --- | --- |
| 12.1 | 项目审计、设计系统、Next-Gen Lab 首页 | 🔄 本报告为审计部分；设计系统/首页待做 |
| 12.2 | 3D Model Studio | ✅ 已完成（commit 64ec584） |
| 12.3 | 3D Gaussian Splatting Viewer | ⏳ 待做 |
| 12.4 | AI Canvas | ✅ 已完成（commit ec97cf7） |
| 12.5 | Astra Intelligence Studio | ✅ 已完成（commit ccd7003） |
| 12.6 | Multimodal Intelligence Lab | ✅ 已完成（commit ccd7003） |
| 12.7 | AI Director | ✅ 已完成（commit 84f4b39） |
| 12.8 | Model Arena | ⏳ 待做 |
| 12.9 | Virtual Try-On + Multi-Agent Lab | ⏳ 待做 |
| 12.10 | 统一视觉验收、响应式、性能、安全测试 | ⏳ 待做 |

---

## 六、待修复清单（按优先级，供实施计划首阶段执行）

1. 🔴 `git rm -r --cached backend/storage` 移除 12 个用户生成内容，确认 `.gitignore` 规则覆盖。
2. 🟠 `.gitignore` 加 `backend/bin/`，`git rm --cached backend/bin/ai-studio-server.exe`。
3. 🟠 `.env.example` 的 `AUTH_SECRET` 改为占位符说明（生产必须随机），MySQL 凭据标注「本地 dev 默认，生产替换」。
4. 🟠 `deploy/seed-data.sql` 头部补注释「生产环境勿部署 demo 账号，密码仅供本地演示」。
5. 🟡 评估 `frontend/dist/` 是否从 git 移除（改由打包 zip 交付）。

---

## 七、历史提交中的敏感数据说明

`git rm --cached` 只移除当前索引，**历史提交中的 blob 仍可被访问**。若要彻底清除历史中的 `backend/storage/out/` 内容，需 `git filter-repo`（或 BFG）重写历史并强制推送——这会改变所有 commit SHA，属于破坏性操作，需单独确认后再执行。当前 Gitee 仓库若为私有仓库，风险等级下调；若为公开仓库，建议按需重写历史。
