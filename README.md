# Plain Terminal

Windows 11 x64 的独立桌面终端应用。用户主动打开 Plain Terminal，在顶部标签页中运行本机 PowerShell、cmd 或 WSL 2 Ubuntu。

## 当前能力

- Electron 桌面窗口，HTML/CSS/TypeScript 界面；不使用第三方 UI 组件库。
- xterm.js 终端渲染和 node-pty ConPTY 真实伪终端。
- PowerShell、命令提示符、Ubuntu · WSL 三种会话。
- 顶部标签页、创建/关闭/切换会话、窗口尺寸同步。
- Windows 11 原生 Acrylic 材质 + CSS 半透明磨砂视觉。
- `Ctrl+Shift+T` 新建 PowerShell，`Ctrl+Tab` 切换会话。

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

安装包输出到 `release/`。当前项目在 WSL 中可完成前端构建和 Windows PTY 烟测，但桌面窗口和最终安装包应在 Windows 11 x64 上验证。

## 验证

```bash
npm run check
npm run build
```

Windows 原生 PTY 烟测脚本为 `scripts/smoke-win.cjs`，验证三个 Shell 分别执行 `123 * 456` 并检查 WSL Ubuntu 的 `/etc/os-release`。
