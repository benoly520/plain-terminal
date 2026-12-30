import '@xterm/xterm/css/xterm.css';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import './style.css';
import { installTooltips } from './tooltip';
import { cdCompletion } from './cd-completion';
import { initSettings, t, terminalFontOptions, terminalTheme } from './settings';

window.plainTerminal.onWindowShape(square => document.documentElement.classList.toggle('window-square', square));
window.plainTerminal.onWindowState(maximized => {
  document.documentElement.classList.toggle('window-maximized', maximized);
  const button = document.querySelector<HTMLButtonElement>('[data-window-control="toggle-maximize"]');
  if (button) {
    const key = maximized ? 'restoreWindow' : 'maximize';
    button.dataset.tooltip = t(key);
    button.setAttribute('aria-label', t(key));
  }
});
document.querySelectorAll<HTMLButtonElement>('[data-window-control]').forEach(button => {
  button.addEventListener('click', () => window.plainTerminal.controlWindow(button.dataset.windowControl as 'minimize' | 'toggle-maximize' | 'close'));
});

installTooltips();

document.querySelector('#app-version')!.textContent = `v${__APP_VERSION__}`;

type Profile = 'powershell' | 'cmd' | 'wsl';
interface Session { id: string; profile: Profile; distro?: string; terminal: Terminal; pane: HTMLDivElement; fit: FitAddon; pid?: number; exited: boolean; hasInput?: boolean; completion?: ReturnType<typeof cdCompletion>; }

const badges: Record<Profile, string> = { powershell: 'PS', cmd: 'C:', wsl: '⌁' };
let activeId = '';
const sessions = new Map<string, Session>();
const tabs = document.querySelector<HTMLDivElement>('#tabs')!;
const wslProfiles = document.querySelector<HTMLDivElement>('#wsl-profiles')!;
const terminalHost = document.querySelector<HTMLDivElement>('#terminal')!;
const clipboardMenu = document.querySelector<HTMLDivElement>('#terminal-context-menu')!;
const copyItem = clipboardMenu.querySelector<HTMLButtonElement>('[data-clipboard-action="copy"]')!;
const pasteItem = clipboardMenu.querySelector<HTMLButtonElement>('[data-clipboard-action="paste"]')!;
let clipboardTarget: { session: Session; selection: string } | undefined;
const profilesMenu = document.querySelector<HTMLDivElement>('#profiles')!;
const status = document.querySelector<HTMLSpanElement>('#session-status')!;
const addButton = document.querySelector<HTMLButtonElement>('#add-tab')!;
const profileButton = document.querySelector<HTMLButtonElement>('#profiles-button')!;
const historyButton = document.querySelector<HTMLButtonElement>('#history-button')!;
const historyMenu = document.querySelector<HTMLDivElement>('#history-menu')!;
const historyKey = 'plain-terminal.wsl-history';
interface DirectoryHistory { distro: string; cwd: string }
const historyLimit = 30;
const validDirectory = (value: unknown): value is string => typeof value === 'string' &&
  value.startsWith('/') && value.length <= 4096 && !/[\x00-\x1f\x7f]/.test(value);
const sameDirectory = (a: DirectoryHistory, b: DirectoryHistory) => a.distro === b.distro && a.cwd === b.cwd;
function loadHistory(): DirectoryHistory[] {
  try {
    const data = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
    if (!Array.isArray(data)) return [];
    const entries: DirectoryHistory[] = [];
    for (const item of data) {
      if (typeof item?.distro !== 'string' || !item.distro || !validDirectory(item?.cwd)) continue;
      const entry = { distro: item.distro, cwd: item.cwd };
      if (!entries.some(other => sameDirectory(other, entry))) entries.push(entry);
      if (entries.length === historyLimit) break;
    }
    return entries;
  } catch { return []; }
}
let directoryHistory = loadHistory();
function saveHistory() {
  try { localStorage.setItem(historyKey, JSON.stringify(directoryHistory)); }
  catch (error) { console.warn('Could not save WSL directory history', error); }
}
function addHistory(entry: DirectoryHistory) {
  if (directoryHistory[0] && sameDirectory(directoryHistory[0], entry)) return;
  directoryHistory = [entry, ...directoryHistory.filter(item => !sameDirectory(item, entry))].slice(0, historyLimit);
  saveHistory();
}
function parseOsc7(data: string): string | undefined {
  // The local Bash hook emits hostless URIs; ignore host-qualified reports (e.g. SSH).
  if (!data.startsWith('file:///') || data.length > 16384) return;
  try {
    const cwd = decodeURIComponent(data.slice('file://'.length));
    if (validDirectory(cwd)) return cwd;
  } catch { /* Ignore invalid reports. */ }
}
function setMenu(menu: HTMLElement, trigger: HTMLButtonElement, open: boolean) {
  menu.hidden = !open;
  trigger.ariaExpanded = String(open);
}
function renderHistory() {
  const heading = document.createElement('span');
  heading.className = 'menu-heading';
  heading.dataset.i18n = 'history';
  heading.textContent = t('history');
  historyMenu.replaceChildren(heading);
  if (!directoryHistory.length) {
    const empty = document.createElement('span');
    empty.className = 'history-empty';
    empty.dataset.i18n = 'historyEmpty';
    empty.textContent = t('historyEmpty');
    historyMenu.append(empty);
    return;
  }
  for (const entry of directoryHistory) {
    const row = document.createElement('div');
    row.className = 'history-row';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'history-open';
    open.dataset.tooltip = `${entry.distro} — ${entry.cwd}`;
    open.innerHTML = '<span class="shell-icon" aria-hidden="true"></span><span class="history-item-copy"><span class="history-distro"></span><span class="history-path"></span></span>';
    open.querySelector('.shell-icon')!.textContent = badges.wsl;
    open.querySelector('.history-distro')!.textContent = entry.distro;
    open.querySelector('.history-path')!.textContent = entry.cwd;
    open.addEventListener('click', () => {
      setMenu(historyMenu, historyButton, false);
      void createSession('wsl', entry.distro, entry.cwd);
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'history-remove';
    remove.textContent = '×';
    remove.dataset.tooltip = t('removeHistory');
    remove.ariaLabel = `${remove.dataset.tooltip}: ${entry.distro} — ${entry.cwd}`;
    remove.addEventListener('click', () => {
      directoryHistory = directoryHistory.filter(item => !sameDirectory(item, entry));
      saveHistory();
      const next = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      if (!historyMenu.querySelector('.history-row')) renderHistory();
      (next?.querySelector<HTMLButtonElement>('.history-remove') ?? historyButton).focus();
    });
    row.append(open, remove);
    historyMenu.append(row);
  }
}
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
function sessionTitle(session: Session) { return session.distro ?? t(session.profile); }
function updateTabs() {
  tabs.replaceChildren(...[...sessions.values()].map(session => {
    const button = document.createElement('button'); button.className = `tab ${session.id === activeId ? 'active' : ''}`; button.type = 'button'; button.role = 'tab'; button.ariaSelected = String(session.id === activeId);
    button.innerHTML = `<span class="tab-glyph">${badges[session.profile]}</span><span class="tab-title"></span><span class="tab-close" data-tooltip="${t('close')}">×</span>`;
    const label = button.querySelector<HTMLElement>('.tab-title')!;
    label.textContent = label.dataset.tooltip = sessionTitle(session);
    button.addEventListener('click', event => { if (!(event.target as HTMLElement).classList.contains('tab-close')) selectSession(session.id);
      else if (session.exited) closeSession(session.id);
      else askToClose(session); });
    return button;
  }));
  const current = active();
  status.textContent = current ? (current.exited ? t('exited') : sessionTitle(current)) : t('empty');
}
function selectSession(sessionId: string) {
  active()?.completion?.dismiss();
  closeClipboardMenu();
  activeId = sessionId; [...sessions.values()].forEach(s => s.pane.classList.toggle('terminal-hidden', s.id !== sessionId));
  sessions.get(sessionId)?.fit.fit(); updateTabs(); sessions.get(sessionId)?.terminal.focus();
}
const confirmation = document.querySelector<HTMLDialogElement>('#confirm-dialog')!;
confirmation.querySelectorAll<HTMLButtonElement>('[data-dialog-close]').forEach(button => {
  button.addEventListener('click', () => confirmation.close(button.dataset.dialogClose));
});
let confirmationPending = false;
function askToClose(session?: Session) {
  if (confirmationPending) return;
  closeClipboardMenu();
  confirmationPending = true;
  const title = session ? t('close') : t('quit');
  document.querySelector('#confirm-heading')!.textContent = session ? `${title} · ${sessionTitle(session)}` : title;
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

  session.completion?.dispose();
  session.terminal.dispose(); session.pane.remove(); window.plainTerminal.close(sessionId); sessions.delete(sessionId);
  if (activeId === sessionId) activeId = sessions.keys().next().value ?? ''; if (activeId) selectSession(activeId); else updateTabs();
}
async function pasteClipboard(session: Session) {
  if (active() !== session || session.exited || session.pid === undefined) return;
  try {
    const text = await window.plainTerminal.readClipboard();
    if (!text || active() !== session || session.exited || session.pid === undefined) return;
    if (/[\r\n]/.test(text) && !window.confirm(t('pastePrompt'))) return;
    session.terminal.paste(text);
  } catch (error) {
    console.error('Could not read clipboard', error);
  }
}

function closeClipboardMenu(restoreFocus = false) {
  const target = clipboardTarget;
  clipboardTarget = undefined;
  clipboardMenu.hidden = true;
  if (restoreFocus && target && active() === target.session) target.session.terminal.focus();
}

function showClipboardMenu(x: number, y: number) {
  const session = active();
  if (!session || settingsDialog.open || confirmation.open) return;
  setMenu(profilesMenu, profileButton, false);
  setMenu(historyMenu, historyButton, false);
  const selection = session.terminal.getSelection();
  clipboardTarget = { session, selection };
  copyItem.setAttribute('aria-disabled', String(!selection));
  pasteItem.setAttribute('aria-disabled', String(session.exited || session.pid === undefined));
  clipboardMenu.hidden = false;
  const { width, height } = clipboardMenu.getBoundingClientRect();
  const margin = 8;
  clipboardMenu.style.left = `${Math.max(margin, Math.min(x, window.innerWidth - width - margin))}px`;
  clipboardMenu.style.top = `${Math.max(margin, Math.min(y, window.innerHeight - height - margin))}px`;
  (selection ? copyItem : pasteItem).focus({ preventScroll: true });
}

// Claim the context menu before xterm moves focus to its hidden textarea.
terminalHost.addEventListener('contextmenu', event => {
  event.preventDefault();
  event.stopPropagation();
  showClipboardMenu(event.clientX, event.clientY);
}, { capture: true });
copyItem.addEventListener('click', () => {
  const target = clipboardTarget;
  if (!target?.selection || active() !== target.session) return;
  window.plainTerminal.writeClipboard(target.selection);
  closeClipboardMenu(true);
});
pasteItem.addEventListener('click', () => {
  const target = clipboardTarget;
  if (!target || active() !== target.session || pasteItem.getAttribute('aria-disabled') === 'true') return;
  closeClipboardMenu(true);
  void pasteClipboard(target.session);
});
clipboardMenu.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeClipboardMenu(true);
  } else if (event.key === 'Tab') {
    event.preventDefault();
    closeClipboardMenu(true);
  } else if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    (event.key === 'Home' || (event.key !== 'End' && document.activeElement === pasteItem) ? copyItem : pasteItem).focus();
  }
});
document.addEventListener('pointerdown', event => {
  if (clipboardTarget && !event.composedPath().includes(clipboardMenu)) closeClipboardMenu();
});
window.addEventListener('blur', () => closeClipboardMenu());
window.addEventListener('resize', () => closeClipboardMenu(true));

function installClipboardShortcuts(session: Session) {
  const element = session.terminal.element;
  element?.addEventListener('copy', event => {
    const selection = session.terminal.getSelection();
    if (!selection) return;
    event.preventDefault();
    event.clipboardData?.setData('text/plain', selection);
    window.plainTerminal.writeClipboard(selection);
  });
  session.terminal.attachCustomKeyEventHandler(event => {
    if (session.completion?.key(event)) { event.preventDefault(); return false; }
    if (event.type === 'keydown' && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
      event.preventDefault();
      const bounds = session.pane.getBoundingClientRect();
      showClipboardMenu(bounds.left + 8, bounds.top + 8);
      return false;
    }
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

async function createSession(profile: Profile, distro?: string, cwd?: string) {
  const sessionId = id(); const fit = new FitAddon();
  const terminal = new Terminal({ allowTransparency: true, cursorBlink: true, ...terminalFontOptions(), lineHeight: 1.25, scrollback: 10000, overviewRuler: { width: 6 }, convertEol: false, theme: terminalTheme() });
  if (profile === 'wsl' && distro) {
    let lastDirectory: string | undefined;
    terminal.parser.registerOscHandler(7, data => {
      const reported = parseOsc7(data);
      if (reported && reported !== lastDirectory) {
        lastDirectory = reported;
        addHistory({ distro, cwd: reported });
      }
      return true;
    });
  }
  terminal.loadAddon(fit);
  const pane = document.createElement('div'); pane.className = 'terminal-pane'; terminalHost.appendChild(pane); terminal.open(pane);
  const session: Session = { id: sessionId, profile, distro, terminal, pane, fit, exited: false }; sessions.set(sessionId, session);
  if (profile === 'wsl') session.completion = cdCompletion(terminal,
    data => window.plainTerminal.write(sessionId, data),
    () => active() === session && !session.exited && session.pid !== undefined &&
      document.activeElement === terminal.textarea && terminal.buffer.active.type === 'normal' &&
      !settingsDialog.open && !confirmation.open);
  terminal.textarea?.addEventListener('compositionstart', () => session.completion?.dismiss());
  terminal.textarea?.addEventListener('blur', () => session.completion?.dismiss());
  installClipboardShortcuts(session); selectSession(sessionId);
  try {
    const started = await window.plainTerminal.createSession({ id: sessionId, profileId: profile, distro, cwd, cols: terminal.cols, rows: terminal.rows });
    if (!sessions.has(sessionId)) { window.plainTerminal.close(sessionId); return; }
    session.pid = started.pid;
    terminal.onData(data => { if (!session.exited) { session.hasInput = true; window.plainTerminal.write(sessionId, data); session.completion?.input(data); } });
    terminal.onResize(({cols, rows}) => { if (!session.exited) window.plainTerminal.resize(sessionId, cols, rows); });
    if (activeId === sessionId) { fit.fit(); if (!confirmation.open && !settingsDialog.open && !clipboardTarget) terminal.focus(); }
    if (!session.exited) window.plainTerminal.resize(sessionId, terminal.cols, terminal.rows);
  } catch (error) {
    if (!sessions.has(sessionId)) return;
    session.exited = true;
    if (profile === 'wsl') refreshProfiles(false, true);
    terminal.writeln(`\r\n${t('launchError')}: ${String(error)}${profile === 'wsl' ? `\r\n${t('wslHint')}` : ''}`);
    updateTabs();
  }
}
window.plainTerminal.onData(({ id: sessionId, data }) => sessions.get(sessionId)?.terminal.write(data));
window.plainTerminal.onExit(({ id: sessionId, exitCode }) => { const session = sessions.get(sessionId); if (!session) return; session.exited = true; session.completion?.dispose(); if (session.profile === 'wsl' && exitCode !== 0 && !session.hasInput) refreshProfiles(false, true); session.terminal.write(`\r\n\x1b[90m[${t('exitCode')} ${exitCode}]\x1b[0m\r\n`); updateTabs(); });
let wslShellCache: ShellInfo[] = [];
let wslLoaded = false;
let wslListFailed = false;
let wslRefresh: Promise<void> | undefined;
let lastWslQuery = 0;
const wslRefreshInterval = 60_000;
function renderWslProfiles(shells: ShellInfo[], message?: 'wslLoading' | 'wslUnavailable') {
  const heading = document.createElement('div');
  heading.className = 'wsl-menu-heading';
  const title = document.createElement('span');
  title.className = 'menu-heading';
  title.dataset.i18n = 'wslDistributions';
  title.textContent = t('wslDistributions');
  const refresh = document.createElement('button');
  refresh.type = 'button';
  refresh.className = 'wsl-refresh';
  refresh.dataset.wslRefresh = 'true';
  refresh.dataset.i18nLabel = 'wslRefresh';
  refresh.dataset.tooltip = t('wslRefresh');
  refresh.ariaLabel = t('wslRefresh');
  refresh.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M13 7a5.1 5.1 0 1 0-.6 4M13 3.5V7H9.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  heading.append(title, refresh);
  wslProfiles.hidden = false;
  wslProfiles.replaceChildren(heading);
  if (message && !shells.length) {
    const notice = document.createElement('span');
    notice.className = 'wsl-notice';
    notice.setAttribute('role', 'status');
    notice.dataset.i18n = message;
    notice.textContent = t(message);
    wslProfiles.append(notice);
    return;
  }
  const wsl = shells.filter(shell => shell.id === 'wsl' && shell.distro);
  if (!wsl.length) {
    const notice = document.createElement('span');
    notice.className = 'wsl-notice';
    notice.dataset.i18n = 'wslEmpty';
    notice.textContent = t('wslEmpty');
    wslProfiles.append(notice);
    return;
  }
  for (const shell of wsl) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.shell = 'wsl'; button.dataset.distro = shell.distro;
    const icon = document.createElement('span');
    icon.className = 'shell-icon'; icon.textContent = badges.wsl; icon.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'wsl-name'; label.textContent = label.dataset.tooltip = shell.name;
    button.append(icon, label);
    if (shell.isDefault) {
      const marker = document.createElement('span');
      marker.className = 'wsl-default'; marker.dataset.i18n = 'wslDefault'; marker.textContent = t('wslDefault');
      button.append(marker);
    }
    wslProfiles.append(button);
  }
}
function renderCachedWsl() {
  renderWslProfiles(wslShellCache, !wslLoaded ? 'wslLoading' : wslListFailed ? 'wslUnavailable' : undefined);
}
function refreshProfiles(manual = false, force = false) {
  if (wslRefresh || (!manual && !force && Date.now() - lastWslQuery < wslRefreshInterval)) return;
  lastWslQuery = Date.now();
  if (manual) wslProfiles.setAttribute('aria-busy', 'true');
  wslRefresh = (async () => {
    try {
      const shells = await window.plainTerminal.listShells();
      wslShellCache = shells.filter(shell => shell.id === 'wsl' && shell.distro);
      wslListFailed = false;
    } catch (error) {
      wslListFailed = true;
      console.warn('Could not list WSL distributions', error);
      if (manual) status.textContent = t('wslUnavailable');
    } finally {
      const firstResult = !wslLoaded;
      wslLoaded = true;
      wslRefresh = undefined;
      wslProfiles.removeAttribute('aria-busy');
      // Background updates must not move the entries while the menu is in use.
      if (!profilesMenu.hidden && (manual || firstResult)) {
        const restoreFocus = document.activeElement?.matches('.wsl-refresh');
        renderCachedWsl();
        if (restoreFocus) wslProfiles.querySelector<HTMLButtonElement>('.wsl-refresh')?.focus();
      }
    }
  })();
}
function toggleMenu() {
  setMenu(historyMenu, historyButton, false);
  if (profilesMenu.hidden) renderCachedWsl();
  setMenu(profilesMenu, profileButton, profilesMenu.hidden);
}
addButton.addEventListener('click', () => createSession('powershell')); profileButton.addEventListener('click', toggleMenu);
let openingAdministrator = false;
profilesMenu.addEventListener('click', async event => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-shell], [data-admin-shell], [data-wsl-refresh]');
  if (!target) return;
  if (target.dataset.wslRefresh === 'true') {
    void refreshProfiles(true);
    return;
  }
  profilesMenu.hidden = true; profileButton.ariaExpanded = 'false';
  const adminProfile = target.dataset.adminShell;
  if (adminProfile === 'powershell' || adminProfile === 'cmd') {
    if (openingAdministrator) return; openingAdministrator = true;
    try { if (await window.plainTerminal.openAdministrator(adminProfile) === 'failed') status.textContent = t('adminError'); }
    catch { status.textContent = t('adminError'); } finally { openingAdministrator = false; }
    return;
  }
  if (target.dataset.shell === 'powershell' || target.dataset.shell === 'cmd') void createSession(target.dataset.shell);
  else if (target.dataset.shell === 'wsl' && target.dataset.distro) void createSession('wsl', target.dataset.distro);
});
historyButton.addEventListener('click', () => {
  const open = historyMenu.hidden;
  setMenu(profilesMenu, profileButton, false);
  if (open) renderHistory();
  setMenu(historyMenu, historyButton, open);
});
document.addEventListener('click', event => {
  const target = event.target as Node;
  if (!profilesMenu.contains(target) && !profileButton.contains(target)) setMenu(profilesMenu, profileButton, false);
  if (!historyMenu.contains(target) && !historyButton.contains(target)) {
    // A delete may have removed its button before this listener runs.
    if (!event.composedPath().includes(historyMenu)) setMenu(historyMenu, historyButton, false);
  }
});
window.addEventListener('resize', scheduleFit);
document.addEventListener('keydown', event => {
  if (settingsDialog.open || confirmation.open || clipboardTarget) return;
  if (event.key === 'Escape' && !historyMenu.hidden) {
    event.preventDefault();
    setMenu(historyMenu, historyButton, false);
    historyButton.focus();
    return;
  }
  if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 't') { event.preventDefault(); createSession('powershell'); return; }
  if (event.ctrlKey && event.key === 'Tab') { event.preventDefault(); const ids = [...sessions.keys()]; if (ids.length) selectSession(ids[(ids.indexOf(activeId) + 1) % ids.length]!); return; }
});
async function start() {
  try {
    const startup = await window.plainTerminal.startup();
    document.querySelector<HTMLElement>('#admin-profiles')!.hidden = !startup.allowElevation;
    document.querySelector<HTMLElement>('#admin-badge')!.hidden = !startup.administrator;
    refreshProfiles();
    window.setInterval(() => { if (!document.hidden) refreshProfiles(); }, wslRefreshInterval);
    window.addEventListener('focus', () => refreshProfiles());
    await createSession(startup.profile);
  } catch (error) {
    status.textContent = t('launchError');
    console.error(error);
  }
}
void start();
