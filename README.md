# Plain Terminal

Windows 11 x64 的独立桌面终端应用。用户主动打开 Plain Terminal，在顶部标签页中运行本机 PowerShell、cmd 或 WSL 2 Ubuntu。

## 当前能力

- Electron 桌面窗口，HTML/CSS/TypeScript 界面；不使用第三方 UI 组件库。
- xterm.js 终端渲染和 node-pty ConPTY 真实伪终端。
- PowerShell、命令提示符、Ubuntu · WSL 三种会话。
- 顶部标签页、创建/关闭/切换会话、窗口尺寸同步。
- 普通窗口采用可调的半透明圆角背景和柔和外框阴影；最大化或全屏时仍可调节背景不透明度。
- `Ctrl+V` / `Ctrl+Shift+V` 粘贴，选中文本后 `Ctrl+Shift+C` 或 `Ctrl+C` 复制（无选区时 `Ctrl+C` 保留终端中断行为），右键也可复制/粘贴；终端区域支持鼠标拖选；在启用了鼠标捕获的程序里（如开启鼠标模式的 tmux），按住 `Shift` 再拖选。粘贴含换行的文本前会提示确认。
- `Ctrl+Shift+T` 新建 PowerShell，`Ctrl+Tab` 切换会话。

## 外观和语言

点击顶部标签栏右侧的齿轮。界面默认英文，可切换简体中文；背景不透明度为 0–100%（默认 35%）。主题支持十种预设和自定义选色器 / HEX 输入；终端字体支持 Cascadia Code、Cascadia Mono、Consolas、Courier New，字号支持 10–32px，中文字体可独立选择微软雅黑（默认）、等线或宋体。改动实时预览，不影响正在运行的 Shell。点击「保存」写入本机；「取消」、右上角关闭或 Esc 放弃未保存的改动。

## 开发

```bash
npm ci
npm start
```

需要 Windows 版 Node.js 22.12 或更新版本（建议 24 LTS）。必须在 Windows 11 x64 上运行桌面程序，且需要已安装 PowerShell/cmd。Ubuntu 标签要求 WSL 2 中存在名为 `Ubuntu` 的发行版，可用 `wsl --list --verbose` 检查。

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
