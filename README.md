# Plain Terminal

Windows 11 x64 的独立桌面终端应用。用户主动打开 Plain Terminal，在顶部标签页中运行本机 PowerShell、cmd 或本机已注册的 WSL 发行版。

## 当前能力

- Electron 桌面窗口，HTML/CSS/TypeScript 界面；不使用第三方 UI 组件库。
- xterm.js 终端渲染和 node-pty ConPTY 真实伪终端。
- PowerShell、命令提示符及本机 WSL 会话；Windows 打包版可通过 UAC 在独立管理员窗口打开 PowerShell 或 CMD。管理员窗口内会话均继承高权限，设置独立且临时保存。出于权限边界和安全考虑，不在普通窗口内混合管理员标签页；详见 [SDD 管理员会话的窗口隔离](docs/SDD.md#81-管理员会话的窗口隔离已确认)。
- 顶部标签页、创建/关闭/切换会话、窗口尺寸同步。
- 普通窗口采用可调的半透明圆角背景和柔和外框阴影；最大化或全屏时仍可调节背景不透明度。
- `Ctrl+V` / `Ctrl+Shift+V` 粘贴，选中文本后 `Ctrl+Shift+C` 或 `Ctrl+C` 复制（无选区时 `Ctrl+C` 保留终端中断行为），右键打开「复制 / 粘贴」菜单，不会直接读写剪贴板；终端区域支持鼠标拖选；在启用了鼠标捕获的程序里（如开启鼠标模式的 tmux），按住 `Shift` 再拖选。粘贴含换行的文本前会提示确认。
- `Ctrl+Shift+T` 新建 PowerShell，`Ctrl+Tab` 切换会话。

## 最近会话

点击顶部时钟图标查看最近 30 个 WSL 目录。Bash 会在提示符处自动报告当前目录，不改写 `.bashrc`。历史仅保存在本机，不记录命令或输出。点击条目在新标签打开对应发行版和目录，点击 × 删除该条记录。

## 外观和语言

点击顶部标签栏右侧的齿轮。界面默认英文，可切换简体中文；背景不透明度为 0–100%（默认 35%），下方可选 Windows Acrylic 磨砂（默认关闭，需 Windows 11 22H2 或更新版）。主题支持十种预设和自定义选色器 / HEX 输入；终端字体支持 Cascadia Code、Cascadia Mono、Consolas、Courier New，字号支持 10–32px，中文字体可独立选择微软雅黑（默认）、等线或宋体。改动实时预览，不影响正在运行的 Shell。点击「保存」写入本机；「取消」、右上角关闭或 Esc 放弃未保存的改动。

## 开发

```bash
npm ci
npm start
```

需要 Windows 版 Node.js 22.12 或更新版本（建议 24 LTS）。必须在 Windows 11 x64 上运行桌面程序，且需要已安装 PowerShell/cmd。应用启动时后台读取并缓存本机已注册的 WSL 发行版；菜单内提供手动刷新按钮，每个发行版都有同名入口；系统默认项会标记，已停止或 Docker 注册的发行版也会列出。可用 `wsl --list --verbose` 核对。

开发启动（重新构建后启动）：

```bash
npm run dev
```

## Windows 打包

```bash
npm run dist
```

安装包输出到 `release/`。在没有 Wine 的 WSL 环境下，可以用 `npm run dist:zip` 生成 Windows x64 免安装 ZIP。解压整个目录后打开 `Plain Terminal.exe`。

## 验证

```bash
npm run check
npm run build
```

Windows 原生 PTY 烟测脚本为 `scripts/smoke-win.cjs`，验证三个 Shell 分别执行 `123 * 456` 并检查 WSL Ubuntu 的 `/etc/os-release`。

## 版本与变更

功能变更（含修复）递增应用版本最后一位；窗口左上角会自动显示当前版本。参见 [应用变更日志](docs/CHANGELOG.md) 和 [SDD 版本规则](docs/SDD.md#14-变更与版本规则)。
