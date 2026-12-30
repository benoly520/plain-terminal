# 前端是否改造为 React + TypeScript 的分析

> 状态：仅分析与建议，不涉及代码实现，不是已批准的开发计划。
> 基线：Plain Terminal v0.1.39，Windows x64。`docs/SDD.md` 4.2 中 UI 框架仍记为 `OPEN`。

## 1. 结论先行

**当前不建议把前端改造为 React。**

需要先澄清一个前提：前端已经使用 **TypeScript + Vite**（`tsc --noEmit` 严格检查），并不是「原生 JS」。真正的议题是「原生 DOM/模板 + 手写 CSS」是否需要换成「React 组件树 + TSX」。

理由概括：

- React 要解决的是复杂组件树与共享状态的同步问题；当前 UI 是单窗口、少量面板、命令式 xterm 宿主，状态规模小，这类痛点并不突出。
- 最近的几轮 UI 问题（保存/取消按钮视觉高度、overview ruler 白线、滚动条箭头）根因是 **CSS 与 xterm 默认主题**，React 无法自动避免，反而会增加桥接层。
- xterm.js 是长生命周期的命令式对象，输出流直接写 canvas，与 React 的声明式重渲染模型天然有摩擦；迁移涉及的回归面覆盖 ConPTY、WSL、管理员窗口、剪贴板、输入法、双语、透明圆角与阴影等全部既有能力。
- 引入 React 对安装包体积影响可忽略，但会增加前端 JS 体积与依赖；而性能大头在 Electron 运行时，不在 UI 框架（见 `docs/PERFORMANCE-ANALYSIS.md`）。

## 2. 现状盘点

### 2.1 技术栈与依赖

| 层次 | 现状 |
| --- | --- |
| 桌面容器 | Electron 45 + `electron-builder`，主进程与 preload 为 CommonJS（`electron-main.cjs`、`preload.cjs` 等） |
| 前端语言与构建 | TypeScript 5.9 + Vite 7；`npm run check` 为 `tsc --noEmit` |
| UI 实现 | `index.html` 静态模板 + `src/style.css` + 原生 DOM API 手工渲染与事件绑定 |
| 终端渲染 | `@xterm/xterm` 6 + `@xterm/addon-fit`；PTY 由 `node-pty` 提供 |
| 前后端通信 | `contextBridge` 暴露 `window.plainTerminal`（命令 + `onData`/`onExit`/`onWindowState` 等事件） |
| 运行时依赖 | 仅 3 个：`@xterm/xterm`、`@xterm/addon-fit`、`node-pty` |

### 2.2 代码规模

| 文件 | 行数 | 职责 |
| --- | ---: | --- |
| `src/main.ts` | 515 | 会话 Map、标签栏、菜单、剪贴板、确认弹框、xterm 生命周期、IPC 接线 |
| `src/settings.ts` | 359 | 双语字典、主题调色板、偏好持久化、设置弹框实时预览与取消回滚 |
| `src/cd-completion.ts` | 138 | 订阅终端输出，命令式渲染候选浮层 |
| `src/style.css` | 219 | 全部界面样式、主题变量、滚动条与弹框样式 |
| `index.html` | 141 | 窗口骨架、设置与确认弹框结构 |
| `src/tooltip.ts`、`src/background-image.ts`、`src/env.d.ts` | 102 | 自绘 Tooltip、图片导入压缩、类型声明 |

前端产物：JS 约 360 KiB（gzip 约 96 KiB，主要是 xterm.js），CSS 约 24 KiB。相比 Electron 主程序约 240 MiB、ZIP 约 151 MiB，前端代码占比极低。

### 2.3 状态与渲染方式

- 会话状态是 `Map<string, Session>`（含 `Terminal`、DOM pane、`FitAddon`、`pid`、补全器实例）加 `activeId`；这类对象不适合放进 React state。
- `updateTabs()`、`renderHistory()`、`renderWslProfiles()` 通过 `replaceChildren` 重建局部列表；弹框可见性、`hidden`、`aria-*`、`data-i18n` 文案由 `apply()` 与相关函数集中同步。
- 设置弹框采用「实时预览 + 取消回滚」：`beforePreview` 保存打开前快照，`save` 才写入 `localStorage`，`close` 时回滚；图片导入还有 `importId` 作废旧异步请求。
- 终端输出直接由 `window.plainTerminal.onData` 写入 `terminal.write(data)`，不经过任何前端全局状态。`docs/SDD.md` 6.1 的数据流约束也明确要求输出事件不复制到全局状态。
- `cd-completion.ts` 与 `tooltip.ts` 是独立 DOM 工具，直接测量 `getBoundingClientRect()` 并定位 `position: fixed` 浮层。

## 3. 如果改造成 React + TS，收益是什么

| 收益 | 具体体现 | 对当前项目的实际价值 |
| --- | --- | --- |
| 列表与条件渲染声明化 | 标签栏、历史列表、WSL 发行版列表、设置表单由 state 推导，减少手工 `replaceChildren` 与漏同步 | 中等：这些列表目前各有单一渲染函数，规模不大 |
| 状态边界更清晰 | 设置草稿/预览/提交、菜单互斥、确认弹框等可用 reducer/context 表达，减少模块级 `let` | 中等：`settings.ts` 的预览回滚逻辑已有显式快照，但仍依赖 DOM 查询 |
| 组件复用与生态 | 若未来做分屏、工作区、命令面板、设置分页，组件化更顺手 | 低（当前无此类需求；`docs/PRODUCT-DIFFERENTIATION.md` 第 6 节已确认暂不新增功能） |
| TypeScript | 类型安全、IDE 提示 | **零增量**：项目已全面使用 TS，改 React 不等于「从 JS 升 TS」 |
| 解决近期 UI 缺陷 | 按钮高度、白线、滚动条箭头 | **无直接帮助**：均为 CSS / xterm 默认主题问题，已通过样式修复 |

## 4. 成本与风险

### 4.1 xterm.js 与声明式渲染的摩擦

xterm 实例创建成本高、持有 canvas 与事件监听，不能随组件重渲染销毁重建。迁移后仍需用 `useRef` + 一次性 `useEffect` 挂载，并把 `FitAddon`、字体/主题变更、窗口 resize、多标签隐藏复用、PTY 事件订阅全部放进命令式桥接层。换言之，**会话核心仍是原生 DOM 命令式代码**，React 只接管外围面板，反而形成两套并行范式。

高频输出下还要避免把 `onData` 桥接到 React state 引起全树重渲染；焦点管理（终端 textarea、菜单按钮、`dialog` 的 `autofocus` 与 Esc 关闭）也容易被重渲染打断。

### 4.2 回归面覆盖全部既有能力

迁移不是替换模板，而是重新接线全部交互，需逐一回归：

- PowerShell / cmd / WSL 会话创建、缩放、退出码与异常提示；
- 管理员窗口隔离与提权失败提示；
- 剪贴板粘贴换行确认、终端右键菜单、快捷键；
- 中文输入法、字体回退、字号与主题实时切换；
- 双语文案（含 `data-i18n`、`data-i18n-label`、Tooltip 与系统标题栏 IPC 语言同步）；
- 透明圆角、阴影窗口、自绘窗口控制与窗口状态同步；
- WSL 目录历史、OSC 7 上报、cd / 命令名 / Conda 补全；
- 设置弹框实时预览、取消回滚、恢复默认二次确认与背景图片导入。

### 4.3 依赖、体积与性能

- 新增 `react`、`react-dom` 及类型声明，前端 JS gzip 预计从约 96 KiB 增至约 140–150 KiB（约 +50%），但仍远小于 Electron 运行时；对 ZIP 体积几乎无影响。
- 冷启动与内存会略有增加，但远不及 `docs/PERFORMANCE-ANALYSIS.md` 指出的阴影窗口、语言包与非活动标签开销重要。
- 若引入状态库或组件库，依赖与维护成本继续上升；当前 3 个运行时依赖的简洁性会消失。

### 4.4 工程与文档同步

需要调整 Vite/TSX 配置、类型声明、打包产物校验，并同步 `docs/SDD.md`（4.2 的 `OPEN` 决策、第 6 章架构图、15.x 验收项）与 `docs/CHANGELOG.md`；现有 `scripts/smoke-win.cjs` 不覆盖 UI 状态，迁移期间缺少自动化保护网。

## 5. 与其他分析文档的一致性

| 文档 | 已有结论 | 对本议题的启发 |
| --- | --- | --- |
| `docs/PERFORMANCE-ANALYSIS.md` 第 3–4 节 | 不建议直接迁移 Tauri 2；优先裁剪语言包、建立内存基准、评估阴影窗口与非活动标签 | 框架替换的收益应来自可实测的痛点，而非「换栈更现代」；前端框架不是当前瓶颈 |
| `docs/PRODUCT-DIFFERENTIATION.md` 第 6 节 | 现有功能已满足日常 CLI 使用，暂不新增功能，优先界面细节与稳定性 | 当前投入应继续放在 UI 一致性与回归防护，而不是重构 |
| `docs/SDD.md` 4.2 | UI 框架为 `OPEN`，早期建议 React 或 Svelte；状态只保存会话元数据与配置 | 该建议形成于架构讨论阶段，尚未经过实现规模验证；数据流约束同样适用于 React 方案 |

## 6. 建议的投入顺序

1. **P0：把 UI 一致性固化下来。** 统一按钮/滚动条/弹框的样式令牌与规则，避免再次出现「同尺寸控件看起来不一致」；把 xterm 默认主题色（如 `overviewRulerBorder`）纳入显式配置。
2. **P0：建立前端回归检查。** 针对重复出现的问题增加可重复的 DOM 几何/样式断言与截图对比（按钮高度、白线、滚动条箭头、弹框焦点与双语切换），使后续调整有保护网。
3. **P1：按 `PERFORMANCE-ANALYSIS.md` 处理真正的大头。** 裁剪语言包、建立 Windows 进程内存基准、评估阴影窗口与非活动标签开销。
4. **P2：在不换框架的前提下改善代码组织。** 可将 `settings.ts` 的预览/回滚逻辑抽成纯函数状态机，把重复的 DOM 查询与 `data-i18n` 同步收敛到小工具模块；这些改动低成本、低风险，且能为未来任何迁移打基础。

## 7. 何时重新评估 React

出现以下任一情况时，值得再做一次正式评估并做小范围原型：

- 新增需要复杂共享状态的功能（分屏/多窗格、项目工作区、命令面板、可配置布局），原生 DOM 同步明显吃力；
- 标签、菜单、弹框、设置的 UI 状态同步频繁出现缺陷，修复成本开始超过重构成本；
- 多人协作开发前端，需要统一组件规范和工程约束；
- 需要复用成熟组件生态（虚拟列表、复杂表单、富交互设置页）。

若届时决定迁移，建议**渐进式**而非一次性重写：保留现有 xterm 宿主与 IPC 层，先在新功能模块或设置弹框引入 React，验证焦点、输入法、透明窗口与性能无回归后再逐步替换外围面板；不把终端输出流纳入 React 状态。

## 8. 迁移前必须通过的验证清单（供未来决策使用）

- ConPTY 与动态 WSL 发行版、目录历史、管理员窗口隔离全部可用；
- 剪贴板快捷键与换行确认、中文输入与字体回退、双语界面（含 Tooltip）无回归；
- 透明圆角、阴影窗口、自绘窗口控制与最大化/还原行为一致；
- 多标签切换、高频输出、滚动与 `FitAddon` 尺寸变化无掉帧、无输出丢失；
- 冷启动时间、空闲/负载内存和产物体积与基线对比可接受；
- 自动化 UI 几何/截图回归全部通过。
