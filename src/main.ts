import '@xterm/xterm/css/xterm.css';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import './style.css';
import { initSettings, t, terminalFontOptions, terminalTheme } from './settings';

window.plainTerminal.onWindowShape(square => document.documentElement.classList.toggle('window-square', square));

document.querySelector('#app-version')!.textContent = `v${__APP_VERSION__}`;

type Profile = 'powershell' | 'cmd' | 'ubuntu';
interface Session { id: string; profile: Profile; terminal: Terminal; pane: HTMLDivElement; fit: FitAddon; pid?: number; exited: boolean; }

const badges: Record<Profile, string> = { powershell: 'PS', cmd: 'C:', ubuntu: '⌁' };
let activeId = '';
const sessions = new Map<string, Session>();
const tabs = document.querySelector<HTMLDivElement>('#tabs')!;
const terminalHost = document.querySelector<HTMLDivElement>('#terminal')!;
const profilesMenu = document.querySelector<HTMLDivElement>('#profiles')!;
const status = document.querySelector<HTMLSpanElement>('#session-status')!;
const addButton = document.querySelector<HTMLButtonElement>('#add-tab')!;
const profileButton = document.querySelector<HTMLButtonElement>('#profiles-button')!;
let fitFrame: number | undefined;
const settingsDialog = initSettings(({ language, theme, font }) => {
  if (language) updateTabs();
  if (theme) for (const session of sessions.values()) session.terminal.options.theme = terminalTheme();
  if (font) {
    const options = terminalFontOptions();
    for (const session of sessions.values()) Object.assign(session.terminal.options, options);
    scheduleFit();
  }
});

function id() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function active() { return sessions.get(activeId); }
function scheduleFit() {
  if (fitFrame !== undefined) return;
  fitFrame = requestAnimationFrame(() => {
    fitFrame = undefined;
    active()?.fit.fit();
  });
}
function updateTabs() {
  tabs.replaceChildren(...[...sessions.values()].map(session => {
    const button = document.createElement('button'); button.className = `tab ${session.id === activeId ? 'active' : ''}`; button.type = 'button'; button.role = 'tab'; button.ariaSelected = String(session.id === activeId);
    button.innerHTML = `<span class="tab-glyph">${badges[session.profile]}</span><span class="tab-title">${t(session.profile)}</span><span class="tab-close" title="${t('close')}">×</span>`;
    button.addEventListener('click', event => { if (!(event.target as HTMLElement).classList.contains('tab-close')) selectSession(session.id);
      else if (session.exited) closeSession(session.id);
      else askToClose(session); });
    return button;
  }));
  const current = active();
  status.textContent = current ? t(current.exited ? 'exited' : current.profile) : t('empty');
}
function selectSession(sessionId: string) {
  activeId = sessionId; [...sessions.values()].forEach(s => s.pane.classList.toggle('terminal-hidden', s.id !== sessionId));
  sessions.get(sessionId)?.fit.fit(); updateTabs(); sessions.get(sessionId)?.terminal.focus();
}
const confirmation = document.querySelector<HTMLDialogElement>('#confirm-dialog')!;
let confirmationPending = false;
function askToClose(session?: Session) {
  if (confirmationPending) return;
  confirmationPending = true;
  const title = session ? t('close') : t('quit');
  document.querySelector('#confirm-heading')!.textContent = session ? `${title} · ${t(session.profile)}` : title;
  document.querySelector('#confirm-text')!.textContent = t(session ? 'closePrompt' : 'quitPrompt');
  document.querySelector('#confirm-action')!.textContent = session ? title : t('quitAction');
  confirmation.returnValue = 'cancel';
  confirmation.addEventListener('close', () => {
    confirmationPending = false;
    const accepted = confirmation.returnValue === 'accept';
    if (!session) window.plainTerminal.respondToQuit(accepted);
    else if (accepted) closeSession(session.id);
    if (!settingsDialog.open && (session || !accepted)) active()?.terminal.focus();
  }, { once: true });
  confirmation.showModal();
}
window.plainTerminal.onQuitRequest(() => {
  if (confirmationPending) {
    window.plainTerminal.respondToQuit(false);
    return;
  }
  askToClose();
});
function closeSession(sessionId: string) {
  const session = sessions.get(sessionId); if (!session) return;

  session.terminal.dispose(); session.pane.remove(); window.plainTerminal.close(sessionId); sessions.delete(sessionId);
  if (activeId === sessionId) activeId = sessions.keys().next().value ?? ''; if (activeId) selectSession(activeId); else updateTabs();
}
async function pasteClipboard(session: Session) {
  try {
    const text = await window.plainTerminal.readClipboard();
    if (!text || active() !== session || session.exited || session.pid === undefined) return;
    if (/[\r\n]/.test(text) && !window.confirm(t('pastePrompt'))) return;
    session.terminal.paste(text);
  } catch (error) {
    console.error('Could not read clipboard', error);
  }
}

function installClipboardShortcuts(session: Session) {
  const element = session.terminal.element;
  element?.addEventListener('copy', event => {
    const selection = session.terminal.getSelection();
    if (!selection) return;
    event.preventDefault();
    event.clipboardData?.setData('text/plain', selection);
    window.plainTerminal.writeClipboard(selection);
  });
  element?.addEventListener('contextmenu', event => {
    event.preventDefault();
    const selection = session.terminal.getSelection();
    if (selection) window.plainTerminal.writeClipboard(selection);
    else void pasteClipboard(session);
  });
  session.terminal.attachCustomKeyEventHandler(event => {
    if (event.type !== 'keydown' || !event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return true;
    const key = event.key.toLowerCase();
    if (key === 'v') {
      event.preventDefault();
      if (!event.repeat) void pasteClipboard(session);
      return false;
    }
    if (key === 'c' && (event.shiftKey || session.terminal.hasSelection())) {
      event.preventDefault();
      const selection = session.terminal.getSelection();
      if (selection) window.plainTerminal.writeClipboard(selection);
      return false;
    }
    return true;
  });
}

async function createSession(profile: Profile) {
  const sessionId = id(); const fit = new FitAddon();
  const terminal = new Terminal({ allowTransparency: true, cursorBlink: true, ...terminalFontOptions(), lineHeight: 1.25, scrollback: 10000, convertEol: false, theme: terminalTheme() });
  terminal.loadAddon(fit);
  const pane = document.createElement('div'); pane.className = 'terminal-pane'; terminalHost.appendChild(pane); terminal.open(pane);
  const session: Session = { id: sessionId, profile, terminal, pane, fit, exited: false }; sessions.set(sessionId, session); installClipboardShortcuts(session); selectSession(sessionId);
  try {
    const started = await window.plainTerminal.createSession({ id: sessionId, profileId: profile, cols: terminal.cols, rows: terminal.rows });
    if (!sessions.has(sessionId)) { window.plainTerminal.close(sessionId); return; }
    session.pid = started.pid;
    terminal.onData(data => { if (!session.exited) window.plainTerminal.write(sessionId, data); });
    terminal.onResize(({cols, rows}) => { if (!session.exited) window.plainTerminal.resize(sessionId, cols, rows); });
    if (activeId === sessionId) { fit.fit(); if (!confirmation.open && !settingsDialog.open) terminal.focus(); }
    if (!session.exited) window.plainTerminal.resize(sessionId, terminal.cols, terminal.rows);
  } catch (error) {
    if (!sessions.has(sessionId)) return;
    session.exited = true;
    terminal.writeln(`\r\n${t('launchError')}: ${String(error)}${profile === 'ubuntu' ? `\r\n${t('wslHint')}` : ''}`);
    updateTabs();
  }
}
window.plainTerminal.onData(({ id: sessionId, data }) => sessions.get(sessionId)?.terminal.write(data));
window.plainTerminal.onExit(({ id: sessionId, exitCode }) => { const session = sessions.get(sessionId); if (!session) return; session.exited = true; session.terminal.write(`\r\n\x1b[90m[${t('exitCode')} ${exitCode}]\x1b[0m\r\n`); updateTabs(); });
function toggleMenu() { profilesMenu.hidden = !profilesMenu.hidden; profileButton.ariaExpanded = String(!profilesMenu.hidden); }
addButton.addEventListener('click', () => createSession('powershell')); profileButton.addEventListener('click', toggleMenu);
profilesMenu.addEventListener('click', event => { const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-shell]'); if (!target) return; createSession(target.dataset.shell as Profile); profilesMenu.hidden = true; profileButton.ariaExpanded = 'false'; });
document.addEventListener('click', event => { if (!profilesMenu.contains(event.target as Node) && !profileButton.contains(event.target as Node)) { profilesMenu.hidden = true; profileButton.ariaExpanded = 'false'; } });
window.addEventListener('resize', scheduleFit);
document.addEventListener('keydown', event => {
  if (settingsDialog.open || confirmation.open) return;
  if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 't') { event.preventDefault(); createSession('powershell'); return; }
  if (event.ctrlKey && event.key === 'Tab') { event.preventDefault(); const ids = [...sessions.keys()]; if (ids.length) selectSession(ids[(ids.indexOf(activeId) + 1) % ids.length]!); return; }
});
createSession('powershell');
