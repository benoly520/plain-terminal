# Plain Terminal — SDD（Software Design Document）

> 状态：实现中 v0.4\
> 日期：2026-12-24\
> 范围：Windows 11 x64 首发，后续扩展 macOS\
> 界面技术栈：Windows 首版即采用 HTML/CSS/TypeScript，后续 macOS 版复用同一套前端\
> 实现策略：先完成设计确认，再开始编码

## 1. 文档目的

本文档以规范驱动（Specification-Driven Development，SDD）的方式定义 Plain Terminal 的产品边界、用户行为、系统架构、接口约束、验收标准和演进路线。后续实现、测试和评审都应以本文档及其批准后的变更记录为依据。

本文档不是 UI 视觉稿，也不是具体代码实现；涉及尚未确认的内容使用 `OPEN` 标记。

## 2. 产品概述

Plain Terminal 是一个面向开发者和高级用户的现代终端桌面应用，目标是在 Windows 11 上提供比传统 cmd/PowerShell 主机更好的终端承载体验，同时继续调用用户已有的 shell、命令、脚本和工具。

### 2.1 使用方式（已确认）

Plain Terminal 是独立桌面终端应用。用户通过应用图标、开始菜单或快捷方式主动打开 Plain Terminal，再在应用内启动和使用 PowerShell、cmd 等 shell。这里的“替代”指替代日常使用的终端界面，而非替换 shell 本身或接管操作系统的默认终端宿主。

V1 不修改 Windows 的默认终端设置，不拦截其他程序启动的控制台窗口，不替换系统自带 cmd.exe、powershell.exe 或 Windows Terminal。安装、使用及卸载 Plain Terminal 均不应影响这些工具的正常使用。

核心原则：

1. **兼容优先**：不重新发明 shell，优先兼容 PowerShell、cmd、Windows Terminal 可用的其他 shell（如 Git Bash、WSL）。
2. **终端正确性优先**：PTY、ANSI 转义、输入法、复制粘贴、窗口尺寸同步等基础能力必须可靠。
3. **界面与终端解耦**：HTML/TypeScript 只负责呈现和交互；进程、PTY、权限和平台能力由原生后端负责。
4. **跨平台可演进**：Windows 特有能力隔离在平台适配层，未来 macOS 不应重写前端和核心会话模型。
5. **安全默认**：不提权运行，不偷偷执行命令，不将终端内容或用户输入发送到网络。

## 3. 目标与非目标

### 3.1 V1 目标

- 在 Windows 11 x64 上安装、启动并稳定运行。
- 创建多个独立终端会话。
- 默认启动 PowerShell，支持选择 cmd、Git Bash、WSL 等已安装 shell。
- 支持真实 PTY/ConPTY，而不是简单的 stdin/stdout 重定向窗口。
- 正确显示 ANSI 颜色、样式、光标和常见控制序列。
- 支持输入、退格、方向键、Ctrl+C、Ctrl+D、Tab、粘贴和复制。
- 支持终端窗口调整大小，并将尺寸同步给 shell。
- 支持标签页或会话列表、关闭会话、进程退出提示。
- 支持基本配置：默认 shell、字体、字号、主题、起始目录。
- 支持清晰的错误提示和可定位的本地日志。

### 3.2 V1 非目标

- 不实现新的 shell 语言、命令解析器或脚本引擎。
- 不接管 Windows 默认终端宿主，不拦截或重定向外部程序启动的控制台窗口。
- 不替代 PowerShell/cmd 的命令和权限模型。
- 不在 V1 内实现远程 SSH、容器管理、串口终端、内置 AI、插件市场或同步账号。
- 不默认以管理员身份运行。
- 不承诺兼容所有第三方终端程序；先覆盖常见交互式程序并建立兼容性清单。
- 不在 Windows 首发阶段为 macOS 编写平台实现，但接口设计必须预留扩展点。

## 4. 建议技术方案

### 4.1 桌面容器：Tauri 2（建议）

建议使用 **Tauri 2 + Rust + WebView2 + TypeScript**：

- 前端使用 HTML/CSS/TypeScript，适合动画、主题和快速迭代。
- Windows 使用系统 WebView2，安装包和运行时资源通常小于 Electron 方案。
- Rust 适合管理 PTY、子进程、并发、文件系统和平台边界。
- Tauri 的 command/event 模型适合明确限制前后端权限。
- 未来 macOS 可复用大部分前端、领域模型和协议，仅替换 PTY/打包适配层。

**备选方案：Electron。** Electron 的生态、调试工具和终端相关资料更丰富，但资源占用和分发体积更大。如果后续发现 WebView2/Tauri 插件生态无法满足终端兼容性，再评估切换；在未出现具体阻塞前不建议同时维护两套容器。

### 4.2 前端（Windows 首版即采用）

应用界面使用 HTML/CSS/TypeScript，在桌面应用内的 WebView 中运行，不需要用户打开浏览器。采用 Tauri 时，Windows 使用 WebView2，macOS 使用 WKWebView。两端共用前端代码，分别验证字体渲染、输入法、快捷键和窗口行为。终端内容由 xterm.js 渲染；启动 shell 和读写 PTY 由原生后端负责。

- TypeScript，严格类型检查。
- Vite 作为开发构建工具。
- UI 框架：`OPEN`（建议 React 或 Svelte，二者均可；不应影响核心会话协议）。
- xterm.js 作为终端渲染与输入基础组件，配合其 Windows 兼容能力和 fit/web-links 等扩展。
- 状态管理只保存会话元数据、布局和配置；终端输出流不应全部复制到全局状态。

### 4.3 原生后端

- Rust 负责应用生命周期、会话管理、PTY、shell 启动、尺寸变更、退出状态、配置与日志。
- Windows V1 使用 ConPTY（Windows Pseudo Console）承载交互式 shell。
- 应通过抽象接口隐藏 PTY 差异：`PtyProvider`、`ShellResolver`、`WindowIntegration`。
- 不允许把原始 shell 命令拼接进系统 shell 再执行；创建进程时使用参数数组和明确的工作目录/环境变量。

## 5. 用户故事与验收标准

### US-01：启动默认终端

**作为**用户，我希望打开应用后得到一个可输入的终端。

验收：

- 用户主动启动 Plain Terminal（应用图标、开始菜单或快捷方式）后，应用在可配置的默认 shell 中创建会话。
- 独立启动 cmd、PowerShell 或其他终端应用时，其原有行为不受 Plain Terminal 影响。
- shell 的工作目录按配置启动；配置无效时回退到用户目录并提示。
- 终端获得焦点，能执行 `echo`、`cd` 等基础命令。
- 后端启动失败时，界面显示原因、shell 路径和可操作的修复建议。

### US-02：选择 shell

**作为**用户，我希望选择 PowerShell、cmd、Git Bash 或 WSL。

验收：

- 应用能列出已发现且可启动的 shell，并显示名称及路径。
- 用户可将某个 shell 设为默认值。
- shell 不存在、路径失效或启动失败时，不影响其他会话使用。
- shell 发现机制不能执行 shell 配置脚本来“探测”可用性。

### US-03：终端交互

**作为**用户，我希望终端行为接近真实控制台。

验收：

- 支持普通文本、Unicode、ANSI 颜色/样式、光标移动和清屏。
- 支持 Enter、Backspace、方向键、Home/End、Ctrl+C、Ctrl+D、Tab、粘贴。
- 可运行交互式程序进行基本验证，例如 PowerShell、`python` REPL（若已安装）和 `git`。
- 窗口尺寸变化后，shell 的行列数在合理时间内同步。
- 大量输出时界面仍可交互；输出节流不能造成明显字符乱序。

### US-04：会话管理

**作为**用户，我希望同时使用多个终端。

验收：

- 可新建、切换、重命名和关闭会话。
- 关闭仍在运行的 shell 时必须二次确认，或提供明确的“终止进程树”操作。
- shell 自然退出后，会话显示退出码和结束状态，可选择重启。
- 一个会话崩溃或断开不得导致整个应用退出。

### US-05：配置和主题

**作为**用户，我希望按偏好调整终端外观和启动行为。

验收：

- 至少支持默认 shell、起始目录、字体、字号、主题、光标样式和滚动回溯行数。
- 配置保存失败时不应覆盖原有有效配置。
- 主题修改不应破坏终端 ANSI 颜色的可读性。
- 配置格式应版本化，并支持未来迁移。

## 6. 系统架构

```text
┌──────────────────────────────────────────────┐
│ WebView UI                                   │
│ App Shell / Session Tabs / Settings          │
│ Terminal View (xterm.js)                     │
└───────────────┬──────────────────────────────┘
                │ typed commands + events
┌───────────────▼──────────────────────────────┐
│ Tauri bridge / application service           │
│ command validation, event routing, lifecycle │
└───────────────┬──────────────────────────────┘
                │
┌───────────────▼──────────────────────────────┐
│ Rust domain layer                            │
│ SessionManager / Config / Logging            │
│ ShellResolver / PtyProvider                  │
└───────────────┬──────────────────────────────┘
                │ Windows V1
┌───────────────▼──────────────────────────────┐
│ ConPTY + child process                       │
│ PowerShell / cmd / Git Bash / WSL            │
└──────────────────────────────────────────────┘
```

### 6.1 数据流约束

- 用户按键：前端终端组件 → `write_input(session_id, bytes)` → PTY 输入端。
- shell 输出：PTY 输出端 → 后端按块读取 → `session_output(session_id, bytes)` 事件 → 前端终端组件。
- 尺寸变化：前端测量列/行 → `resize_session(session_id, cols, rows)` → ConPTY。
- 进程状态：后端产生 `session_state_changed` 事件，包含启动、运行、退出、错误及退出码。
- 输出事件必须带 `session_id`；前端不得把一个会话的数据写入另一个会话。
- 二进制/编码策略：`OPEN`。建议后端保留字节流，前端按终端兼容策略解码，避免过早损坏非 UTF-8 输出。

## 7. 建议领域接口

以下是行为契约，不要求一开始就固定为最终 Rust/TS 函数名。

```text
create_session(ShellSpec, SessionOptions) -> SessionInfo
write_input(SessionId, ByteBuffer) -> Result
resize_session(SessionId, cols: u16, rows: u16) -> Result
close_session(SessionId, CloseMode) -> Result
list_shells() -> Vec<ShellInfo>
get_config() -> AppConfig
update_config(ConfigPatch) -> Result<AppConfig>
subscribe session_output/session_state_changed
```

`SessionInfo` 至少包含：稳定 ID、显示名称、shell 类型、工作目录、创建时间、当前状态。\
`ShellSpec` 应支持已发现 shell 和用户自定义可执行文件路径，但不得默认允许任意额外参数绕过校验；自定义参数策略标为 `OPEN`。

## 8. 安全与隐私

- 应用以普通用户权限运行，除非用户明确通过操作系统方式自行提权。
- Tauri capability 只开放必要命令；前端不能直接访问任意文件、进程或网络。
- 禁止默认遥测、命令上传、终端内容上传和云端同步。
- 日志默认不记录密码、令牌、完整命令输入或完整终端输出；错误日志应脱敏路径中的敏感信息。
- 粘贴多行命令时提供可选确认，防止把剪贴板中的多行内容直接执行（`OPEN`：默认策略需确认）。
- 外部链接、OSC 8 超链接和文件路径打开行为需经过用户操作，并使用系统默认程序安全打开。
- 终止会话时明确区分“关闭窗口”和“终止进程树”，避免误杀无关进程。

## 9. 性能与可靠性指标（V1 建议基线）

- 冷启动到可输入：普通开发机目标不超过 2 秒（不含首次 WebView2 安装）。
- 普通输出下按键到显示延迟：目标不超过 50 ms。
- 大量输出时前端不得因单次输出事件阻塞 UI；后端应合并小块并限制事件频率。
- 默认回溯不少于 10,000 行，具体内存上限需基准测试后确定。
- shell 退出、PTY 断开、窗口关闭等路径必须释放子进程、句柄和事件监听。
- 应用异常退出后不得损坏配置；下次启动可以恢复到无会话状态。

## 10. 测试规范

### 10.1 单元测试

- shell 发现、路径验证和默认值回退。
- 配置读写、版本迁移和无效配置处理。
- 会话状态机及非法状态转换。
- 尺寸参数校验、退出码解析和错误映射。

### 10.2 集成测试（Windows）

- ConPTY 启动 PowerShell/cmd 并执行固定命令。
- 输入输出往返、Unicode、ANSI、方向键和 Ctrl+C。
- 多会话输出隔离。
- resize 后 `$Host.UI.RawUI` / 控制台尺寸可观察到变化（按 shell 能力定义）。
- shell 自然退出、异常退出和强制关闭后的资源清理。

### 10.3 端到端测试

- 启动应用、创建会话、执行命令、切换标签页、关闭会话。
- 修改配置并重启后验证持久化。
- 无 Git Bash/WSL 等可选 shell 时，核心功能仍正常。

### 10.4 手工兼容性矩阵

| 场景 | V1 要求 |
|---|---|
| Windows PowerShell 5.1 | 必须支持 |
| PowerShell 7 | 应支持 |
| cmd.exe | 必须支持 |
| Git Bash | 应支持，按安装路径发现 |
| WSL | 应支持，具体发行版作为后续细化 |
| Python/Node REPL | 基础交互应支持 |
| 全屏 TUI 程序 | 记录兼容性，V1 不承诺全部支持 |

## 11. 发布与工程规范

- 目标产物：Windows 11 x64 安装包；签名策略为 `OPEN`，但正式发布应纳入代码签名和升级策略。
- 开发构建、测试构建、发布构建必须区分配置。
- CI 至少执行 TypeScript 类型检查、前端构建、Rust 格式检查、Rust 测试和 Windows 集成测试。
- 日志级别、诊断导出和版本信息应可从设置或帮助页获取。
- 任何影响用户行为的改动必须同步更新本 SDD 的需求、接口或验收标准。

## 12. 里程碑

### M0：技术验证

交付一个最小垂直切片：Tauri 窗口 + xterm.js + Rust ConPTY，能启动 PowerShell、输入命令、显示输出并 resize。重点验证 WebView2、ConPTY、编码和 Tauri 事件性能。

### M1：可用单会话

加入 cmd/PowerShell 选择、错误处理、复制粘贴、快捷键、配置、日志和基本主题，形成可供内部使用的 Windows 版本。

### M2：多会话与稳定性

加入标签页/会话管理、退出确认、进程清理、输出节流、自动化测试和兼容性矩阵。

### M3：发布准备

完善安装包、签名、升级、崩溃诊断（默认本地）、帮助文档和发布验收。

### M4：macOS 适配评估

复用前端和领域接口，实现 macOS PTY provider、应用打包和平台差异测试；不要在 Windows V1 中提前引入未经验证的跨平台行为。

## 13. 待确认决策（OPEN）

以下问题建议在开始 M0 前确定：

1. **桌面容器**：是否接受 Tauri 2 + Rust，还是更看重 Electron 的生态和终端插件成熟度？
2. **前端框架**：React、Svelte，还是只使用原生 TypeScript？
3. **默认 shell**：默认 PowerShell 5.1、PowerShell 7（若存在）还是跟随系统默认？
4. **UI 形态**：标签页、左侧会话列表，或两者都要？是否需要分屏？分屏建议放到 V2。
5. **配置位置与格式**：采用 JSON/TOML，是否需要导入导出？
6. **多行粘贴**：默认直接粘贴还是弹出确认？
7. **快捷键**：是否兼容 Windows Terminal 的常用快捷键，冲突时以应用还是 shell 为准？
8. **shell 自定义参数**：是否允许用户为每类 shell 配置参数，如何避免参数注入和错误启动？
9. **窗口能力**：是否需要系统托盘、开机启动、全局快捷键、透明/亚克力效果？这些不应进入最小垂直切片。
10. **发布方式**：仅便携版、安装包，还是两者都提供？是否有代码签名证书？
11. **许可证与品牌**：项目许可证、第三方依赖合规和产品名称/图标是否已确定？

## 14. 变更规则

- 新需求先写入“目标/非目标”或用户故事，再修改架构和验收标准。
- 任何平台特定实现必须说明对应的抽象接口和未来 macOS 影响。
- 需求、接口、测试标准三者必须保持一致；文档中未定义的行为不视为已承诺行为。
- 每次批准的变更增加版本号和简短变更记录。

### 变更记录

| 版本 | 日期 | 说明 |
|---|---|---|
| 0.1 | 2026-12-24 | 初始讨论稿，定义 Windows V1、Tauri/Rust/ConPTY 方案和待确认决策 |
| 0.2 | 2026-12-24 | 明确 Windows 首版即采用 HTML/CSS/TypeScript，macOS 后续复用前端 |
| 0.3 | 2026-12-24 | 确认独立应用、用户主动启动的使用方式，排除系统默认终端接管 |

| 0.4 | 2026-12-24 | 确认顶部标签页、自绘 UI、Acrylic 磨砂和真实 WSL Ubuntu；首版实施采用 Electron + node-pty |

## 15. 首版实施记录（v0.4）

- 首版采用 Electron + node-pty ConPTY + xterm.js，替代此前建议的 Tauri/Rust 路线；HTML/CSS/TS 不变。xterm.js 仅用于终端协议和渲染，所有应用控件自绘。
- 顶部标签页，暂不分屏；Windows 原生 Acrylic，叠加半透明 CSS。
- Ubuntu 会话使用 `wsl.exe --distribution Ubuntu --cd ~`，以发行版默认用户启动交互式 shell，不使用 SSH、不启动模拟终端。
- Windows 原生 ConPTY 三 Shell 命令往返已测试通过；桌面窗口效果、安装包和完整端到端验收尚未完成。其他章节中的 Tauri 架构为历史建议，不是当前实现。
