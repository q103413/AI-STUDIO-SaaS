# AI Studio Workbench · 分阶段实施计划（第 12 轮收尾 → 12.10）

> 依据：第十二部分（导航/统一设计）、第十三部分（技术要求）、第十五部分（实施顺序）。
> 原则：**不一次性修改全部功能，每个阶段独立提交 + 独立验收，避免回归。**

---

## 一、总体目标

把 AI Studio 从「图片 / 视频 / 文档生成网站」升级为**下一代 AI Creative Platform**：既能创作，又能展示、体验、逐步使用最新 AI 技术（3D、3DGS、Astra 多模态、模型对比、虚拟试穿、多智能体），且整体设计统一、导航不失控、安全合规。

---

## 二、设计系统（Design Tokens + 统一组件，12.1 落地）

### 1. Design Tokens（在现有 Tailwind 主题上收口）

现有深色主题已用自定义色板（`ink` / `brand` / `aqua` / `ok` / `warn` / `bad` / `line` / `txt` / `muted` / `faint`）。12.1 增加**语义化 token 层**，所有新页面只引用语义 token，不写死颜色：

| Token 层 | 示例 | 用途 |
| --- | --- | --- |
| 颜色 | `bg-surface` / `bg-surface-raised` / `border-subtle` / `text-primary` / `text-secondary` | 背景/边框/文字分层 |
| 圆角 | `radius-sm/md/lg/xl`（8/12/16/20px） | 统一圆角 |
| 间距 | 4px 基准网格 | 统一间距 |
| 阴影 | `shadow-card` / `shadow-pop` / `shadow-glow` | 层级阴影 |
| 字号 | `text-xs/sm/base` 统一 11/12/13px 起步 | 信息密度 |

### 2. 深浅主题

- 用 CSS 变量 + `data-theme` 属性切换，浅色主题由同一 token 映射（`ink-950` → 近白，`txt` → 近黑）。
- 顶部新增主题切换按钮（`documentElement.dataset.theme = 'light' | 'dark'`，localStorage 持久化 `ai-studio-theme`）。
- 已验收的深色主题保持默认不变，浅色作为增量，不做一次性翻新。

### 3. 统一组件库（`components/ui/`）

收敛各视图重复的裸写结构为可复用组件：

| 组件 | 职责 | 替换范围 |
| --- | --- | --- |
| `PanelCard` | 统一卡片容器（标题 + 徽章 + 内容） | Director/Astra/Multimodal 各面板 |
| `StateView` | Loading / Empty / Error / 成功四态 | 所有视图空态 |
| `StatusBadge` | 未接入/演示/真实 AI 等徽章 | 全局 |
| `SectionHeader` | 面板标题 + 描述 + 右侧动作 | 全局 |
| `EmptyState` / `LoadingState` / `ErrorState` | 三态原子组件 | 全局 |

---

## 三、导航架构：三大分组（12.1 落地，不无限扩张）

**现状问题**：TopBar 已堆 7 个工作室按钮（Agent/画廊/3D/Canvas/Astra/Lab/Director），继续加 Model Arena / Try-On / Multi-Agent 会失控。

**方案**：按需求分三组，TopBar 只保留分组入口，具体工作室归入分组：

```
Create          —— 图像生成 / 视频生成 / 文档生成（进入 Workbench）
Next-Gen Lab    —— 3D Model Studio / 3DGS Viewer / AI Canvas / Astra /
                   Multimodal / AI Director / Model Arena / Virtual Try-On / Multi-Agent Lab
Manage          —— 作品画廊 / 资产管理 / 我的项目 / 积分中心 / 个人设置 / 管理后台
```

- **首页 StudioEntries**：按三组重排为三个 section（Create 3 个 / Next-Gen Lab 9 个 / Manage 6 个），每组标题 + 卡片网格。
- **TopBar**：7 个平铺按钮收敛为「Next-Gen Lab」一个下拉（Teleport 弹层），点击展开 9 个工作室；Manage 入口并入头像菜单。
- **快速导航**：命令面板（Ctrl+K）支持按分组关键词直达任意工作室。

---

## 四、分阶段实施计划

| 阶段 | 内容 | 范围 | 状态 |
| --- | --- | --- | --- |
| **12.0** | 安全修复 | 移除 git 追踪的 storage/exe、加固 .env.example、seed 补注释 | ⏳ 本计划批准后执行 |
| **12.1** | 设计系统 + 导航分组 + Next-Gen Lab 首页 | Design Tokens、深浅主题、三大分组导航、StateView 组件、Lab 首页落地页 | ⏳ |
| 12.2 | 3D Model Studio | 已完成，12.10 复核资源释放 | ✅ |
| 12.3 | 3D Gaussian Splatting Viewer | 高斯泼溅查看器（WebGL2、GPU 释放、上传大小限制） | ⏳ |
| 12.4 | AI Canvas | 已完成 | ✅ |
| 12.5 | Astra Intelligence Studio | 已完成 | ✅ |
| 12.6 | Multimodal Intelligence Lab | 已完成 | ✅ |
| 12.7 | AI Director | 已完成 | ✅ |
| 12.8 | Model Arena | 模型对比（图/视频/文本/推理，读 /api/models，不虚构耗时评分） | ⏳ |
| 12.9 | Virtual Try-On + Multi-Agent Lab | 试穿（Preview 标注）+ 多智能体编排界面（不靠前端定时器模拟） | ⏳ |
| 12.10 | 统一验收 | 视觉/响应式/性能/安全全量回归 | ⏳ |

---

## 五、每阶段通用验收清单（第十三部分要求）

每个阶段完成后**必须**逐项通过才算交付：

1. `npm run typecheck` 通过（vue-tsc 零错误）。
2. `npm run build` 通过（Vite 生产构建成功）。
3. ESLint（若项目已配置；当前未配置则记录，12.1 评估引入）。
4. 实际浏览器测试：核心交互走通（登录态 + 目标工作室 + 上传/编辑/切换）。
5. 检查控制台错误：`tab.dev.logs({ levels: ['error'], limit: 10 })` 为空或已解释。
6. 检查页面布局：三档视口（1440 / 1024 / 390）截图核对，无横向溢出。
7. 检查资源释放：3D 视图退出时 `dispose()` geometry/material/texture、`renderer.dispose()`、取消 rAF、`URL.revokeObjectURL`。
8. 检查现有功能无回归：登录、图像/视频/文档生成、积分扣费、画廊、Agent Studio 全链路抽样回归。
9. 诚实标注复核：未接入能力标「未接入/Preview/Demo」，无伪造耗时/评分/进度/成功。
10. 文档 + git 提交 + 推送 + 打包交付（沿用既有节奏）。

---

## 六、关键技术约束（第十三部分固化）

- 继续 Vue 3 + TS + Pinia，**不引入 vue-router**（保留 `ui.view` 切换体系）。
- 保留 `src/api/index.ts` 统一 API 封装，组件禁止直接 fetch。
- **新依赖先查许可证与兼容性**：仅接受 MIT / ISC / BSD-3 / Apache-2.0，拒绝 GPL/AGPL。
- 3D 页统一：动态导入 + WebGL2（WebGPU 仅作可选增强，需能力检测降级）+ 上传大小限制（模型 ≤ 50MB、图片 ≤ 20MB、视频 ≤ 200MB 等）。
- `prefers-reduced-motion`：全局媒体查询降级动画（12.10 统一）。
- 不新增全局定时器模拟 Agent 执行 / 不伪造 AI 响应 / 不虚构生成耗时与评分。

---

## 七、风险与待确认项

1. 🔴 **历史提交中的 storage blob**：是否需 `git filter-repo` 重写历史（破坏性、改所有 SHA）。需确认仓库公开性 + 是否接受强推。
2. 🟡 **frontend/dist 是否保留入库**：保留则每次构建大 diff，移除则依赖 zip 交付。需确认部署方式。
3. 🟠 **demo 账号策略**：seed 里的 `demo/demo123456` 是否保留（本地演示需保留），生产如何禁用。
