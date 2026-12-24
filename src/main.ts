import '@xterm/xterm/css/xterm.css';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import './style.css';

type Profile = 'powershell' | 'cmd' | 'ubuntu';
interface Session { id: string; profile: Profile; title: string; terminal: Terminal; pane: HTMLDivElement; fit: FitAddon; pid?: number; exited: boolean; }

const profiles: Record<Profile, { title: string; prompt: string; badge: string }> = {
  powershell: { title: 'PowerShell', prompt: 'PS', badge: 'PS' },
  cmd: { title: '命令提示符', prompt: 'C:', badge: 'C:' },
  ubuntu: { title: 'Ubuntu · WSL', prompt: 'ubuntu', badge: '⌁' }
};
let activeId = '';
const sessions = new Map<string, Session>();
const tabs = document.querySelector<HTMLDivElement>('#tabs')!;
const terminalHost = document.querySelector<HTMLDivElement>('#terminal')!;
const profilesMenu = document.querySelector<HTMLDivElement>('#profiles')!;
const status = document.querySelector<HTMLSpanElement>('#session-status')!;
const addButton = document.querySelector<HTMLButtonElement>('#add-tab')!;
const profileButton = document.querySelector<HTMLButtonElement>('#profiles-button')!;

function id() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function active() { return sessions.get(activeId); }
function updateTabs() {
  tabs.replaceChildren(...[...sessions.values()].map(session => {
    const button = document.createElement('button'); button.className = `tab ${session.id === activeId ? 'active' : ''}`; button.type = 'button'; button.role = 'tab'; button.ariaSelected = String(session.id === activeId);
    button.innerHTML = `<span class="tab-glyph">${profiles[session.profile].badge}</span><span class="tab-title">${profiles[session.profile].title}</span><span class="tab-close" title="关闭">×</span>`;
    button.addEventListener('click', event => { if ((event.target as HTMLElement).classList.contains('tab-close')) closeSession(session.id); else selectSession(session.id); });
    return button;
  }));
  status.textContent = active()?.exited ? '已退出' : `${active()?.title ?? '无会话'}`;
}
function selectSession(sessionId: string) {
  activeId = sessionId; [...sessions.values()].forEach(s => s.pane.classList.toggle('terminal-hidden', s.id !== sessionId));
  sessions.get(sessionId)?.fit.fit(); updateTabs(); sessions.get(sessionId)?.terminal.focus();
}
function closeSession(sessionId: string) {
  const session = sessions.get(sessionId); if (!session) return;
  if (!session.exited && !confirm("关闭此会话并结束 Shell？")) return;
  session.terminal.dispose(); session.pane.remove(); window.plainTerminal.close(sessionId); sessions.delete(sessionId);
  if (activeId === sessionId) activeId = sessions.keys().next().value ?? ''; if (activeId) selectSession(activeId); else updateTabs();
}
async function createSession(profile: Profile) {
  const sessionId = id(); const fit = new FitAddon();
  const terminal = new Terminal({ allowTransparency: true, cursorBlink: true, fontFamily: 'Cascadia Code, Cascadia Mono, Consolas, monospace', fontSize: 14, lineHeight: 1.25, scrollback: 10000, convertEol: false, theme: { background: '#00000000', foreground: '#dce9e7', cursor: '#93d9cc', selectionBackground: '#3d777266', black: '#15211f', red: '#f28b82', green: '#a9d6a0', yellow: '#f2ce8b', blue: '#8db9ee', magenta: '#d4a5e7', cyan: '#83d4d0', white: '#dae8e5', brightBlack: '#78918d', brightWhite: '#ffffff' } });
  terminal.loadAddon(fit);
  const pane = document.createElement('div'); pane.className = 'terminal-pane'; terminalHost.appendChild(pane); terminal.open(pane);
  const session: Session = { id: sessionId, profile, title: profiles[profile].title, terminal, pane, fit, exited: false }; sessions.set(sessionId, session); selectSession(sessionId);
  try {
    const started = await window.plainTerminal.createSession({ id: sessionId, profileId: profile, cols: terminal.cols, rows: terminal.rows });
    if (!sessions.has(sessionId)) { window.plainTerminal.close(sessionId); return; }
    session.pid = started.pid;
    terminal.onData(data => { if (!session.exited) window.plainTerminal.write(sessionId, data); });
    terminal.onResize(({cols, rows}) => { if (!session.exited) window.plainTerminal.resize(sessionId, cols, rows); });
    if (activeId === sessionId) { fit.fit(); terminal.focus(); }
    if (!session.exited) window.plainTerminal.resize(sessionId, terminal.cols, terminal.rows);
  } catch (error) {
    if (!sessions.has(sessionId)) return;
    session.exited = true;
    terminal.writeln(`\r\n启动失败：${String(error)}\r\nUbuntu 会话需要已安装的 Ubuntu WSL 发行版。`);
    updateTabs();
  }
}
window.plainTerminal.onData(({ id: sessionId, data }) => sessions.get(sessionId)?.terminal.write(data));
window.plainTerminal.onExit(({ id: sessionId, exitCode }) => { const session = sessions.get(sessionId); if (!session) return; session.exited = true; session.terminal.write(`\r\n\x1b[90m[进程已退出，退出码 ${exitCode}]\x1b[0m\r\n`); updateTabs(); });
function toggleMenu() { profilesMenu.hidden = !profilesMenu.hidden; profileButton.ariaExpanded = String(!profilesMenu.hidden); }
addButton.addEventListener('click', () => createSession('powershell')); profileButton.addEventListener('click', toggleMenu);
profilesMenu.addEventListener('click', event => { const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-shell]'); if (!target) return; createSession(target.dataset.shell as Profile); profilesMenu.hidden = true; profileButton.ariaExpanded = 'false'; });
document.addEventListener('click', event => { if (!profilesMenu.contains(event.target as Node) && !profileButton.contains(event.target as Node)) { profilesMenu.hidden = true; profileButton.ariaExpanded = 'false'; } });
window.addEventListener('resize', () => { const session = active(); if (!session) return; session.fit.fit(); });
document.addEventListener('keydown', event => { if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 't') { event.preventDefault(); createSession('powershell'); } if (event.ctrlKey && event.key === 'Tab') { event.preventDefault(); const ids = [...sessions.keys()]; if (ids.length) selectSession(ids[(ids.indexOf(activeId) + 1) % ids.length]!); } });
createSession('powershell');
