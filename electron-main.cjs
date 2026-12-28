const { app, BrowserWindow, ipcMain, nativeTheme, clipboard, screen, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { isAdministrator, launchAdministrator, startupProfile } = require('./windows-elevation.cjs');
const { spawnSession, listShells, listWslDistributions, isWslDirectory } = require('./windows-pty.cjs');
const { roundedWindowRegion } = require('./window-shape.cjs');
const { attachWindowShadow } = require('./window-shadow.cjs');
let mainWindow;
let administrator = false;
let elevationPending = false;
let adminProfileDirectory;
let language = 'en';
let awaitingQuit = false;
let quitApproved = false;
const sessions = new Map();
const validSize = (cols, rows) => Number.isInteger(cols) && Number.isInteger(rows) && cols > 0 && rows > 0 && cols <= 1000 && rows <= 1000;
const trusted = event => mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents && event.senderFrame === mainWindow.webContents.mainFrame;
function send(channel, payload) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload); }
function closeSession(id) {
  const term = sessions.get(id);
  if (!term) return;
  sessions.delete(id);
  try { term.kill(); } catch (error) { console.error('PTY close:', error.message); }
}
function closeAll() { for (const id of sessions.keys()) closeSession(id); }
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1220, height: 780, minWidth: 720, minHeight: 450,
    transparent: true,
    roundedCorners: true,
    hasShadow: false,
    // Start without Acrylic; the user can opt in through Settings.
    backgroundColor: '#00000000', backgroundMaterial: 'none',
    title: administrator ? 'Plain Terminal (Administrator)' : 'Plain Terminal', titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#d7e5e4', height: 32 },
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', event => event.preventDefault());
  mainWindow.webContents.on('render-process-gone', () => { awaitingQuit = false; closeAll(); });
  mainWindow.on('close', event => {
    if (!sessions.size || quitApproved) return;
    event.preventDefault();
    if (awaitingQuit) return;
    awaitingQuit = true;
    send('app:confirm-quit');
  });
  mainWindow.on('closed', () => { closeAll(); mainWindow = undefined; });
  const win = mainWindow;
  let appliedShape;
  if (process.platform === 'win32') attachWindowShadow(win, BrowserWindow);
  function syncNativeShape() {
    if (process.platform !== 'win32' || win.isDestroyed() || win.isMinimized()) return;
    const square = win.isMaximized() || win.isFullScreen();
    const bounds = win.getBounds();
    const { width, height } = bounds;
    const { scaleFactor } = screen.getDisplayMatching(bounds);
    const shape = square ? 'square' : `${width}x${height}@${scaleFactor}`;
    if (shape === appliedShape) return;
    win.setShape(square ? [] : roundedWindowRegion(width, height, 14));
    appliedShape = shape;
  }
  function syncWindowShape() {
    syncNativeShape();
    send('app:window-shape', win.isMaximized() || win.isFullScreen());
  }
  for (const event of ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'restore']) {
    win.on(event, syncWindowShape);
  }
  win.on('resize', syncNativeShape);
  win.on('move', syncNativeShape);
  screen.on('display-metrics-changed', syncNativeShape);
  win.once('closed', () => screen.off('display-metrics-changed', syncNativeShape));
  win.webContents.on('did-finish-load', syncWindowShape);
  syncNativeShape();
  mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
}
ipcMain.on('app:quit-response', (event, approved) => {
  if (!trusted(event) || !awaitingQuit || typeof approved !== 'boolean') return;
  awaitingQuit = false;
  if (approved) {
    quitApproved = true;
    mainWindow.close();
  }
});
ipcMain.handle('session:create', async (event, options) => {
  if (!trusted(event)) throw new Error('Invalid sender');
  const { id, profileId, distro, cwd, cols, rows } = options || {};
  if (typeof id !== 'string' || id.length > 100 || sessions.has(id) || !validSize(cols, rows) || sessions.size >= 64) throw new Error('无效的会话参数或会话数量已达上限。');
  if (profileId === 'wsl') {
    if (typeof distro !== 'string' || (cwd !== undefined && !isWslDirectory(cwd))) throw new Error('Invalid WSL session.');
    if (cwd !== undefined) {
      const distributions = await listWslDistributions();
      if (!trusted(event)) throw new Error('Invalid sender');
      if (!distributions.some(item => item.distro === distro)) throw new Error('The WSL distribution is no longer registered.');
      if (typeof id !== 'string' || id.length > 100 || sessions.has(id) || !validSize(cols, rows) || sessions.size >= 64) throw new Error('无效的会话参数或会话数量已达上限。');
    }
  }
  const term = spawnSession(profileId, cols, rows, distro, cwd);
  sessions.set(id, term);
  term.onData(data => { if (sessions.get(id) === term) send('pty:data', { id, data }); });
  term.onExit(({ exitCode, signal }) => { if (sessions.get(id) === term) { sessions.delete(id); send('pty:exit', { id, exitCode, signal }); } });
  return { id, profileId, pid: term.pid };
});
ipcMain.on('session:input', (event, value) => {
  if (!trusted(event) || typeof value?.data !== 'string' || value.data.length > 1048576) return;
  try { sessions.get(value.id)?.write(value.data); } catch (error) { console.error('PTY write:', error.message); }
});
ipcMain.on('session:resize', (event, value) => {
  if (!trusted(event) || !value || !validSize(value.cols, value.rows)) return;
  try { sessions.get(value.id)?.resize(value.cols, value.rows); } catch (error) { console.error('PTY resize:', error.message); }
});
ipcMain.on('session:close', (event, value) => { if (trusted(event)) closeSession(value?.id); });
ipcMain.handle('shell:list', event => { if (!trusted(event)) throw new Error('Invalid sender'); return listShells(); });
ipcMain.on('app:frost', (event, enabled) => {
  if (!trusted(event) || typeof enabled !== 'boolean' || process.platform !== 'win32') return;
  const build = Number(os.release().split('.')[2]);
  if (!Number.isInteger(build) || build < 22621) return;
  try { mainWindow.setBackgroundMaterial(enabled ? 'acrylic' : 'none'); }
  catch (error) { console.warn('Could not apply window material:', error.message); }
});
ipcMain.on('app:language', (event, value) => {
  if (trusted(event) && (value === 'en' || value === 'zh-CN')) language = value;
});
ipcMain.handle('app:startup', event => {
  if (!trusted(event)) throw new Error('Invalid sender');
  return {
    administrator,
    allowElevation: process.platform === 'win32' && app.isPackaged && !administrator,
    profile: administrator ? startupProfile(process.argv.slice(1)) : 'powershell',
  };
});
ipcMain.handle('app:open-administrator', async (event, profile) => {
  if (!trusted(event) || !app.isPackaged || process.platform !== 'win32' || administrator || elevationPending || (profile !== 'powershell' && profile !== 'cmd')) return 'failed';
  elevationPending = true;
  try {
    return await launchAdministrator(process.execPath, profile);
  } catch (error) {
    console.error('Administrator launch:', error.message);
    return 'failed';
  } finally {
    elevationPending = false;
  }
});
ipcMain.handle('app:platform', () => process.platform);
ipcMain.handle('clipboard:read', event => trusted(event) ? clipboard.readText() : '');
ipcMain.on('clipboard:write', (event, text) => { if (trusted(event) && typeof text === 'string' && text.length <= 1048576) clipboard.writeText(text); });
// Configure Electron paths before app readiness and before creating any WebContents.
let startupError;
try {
  administrator = isAdministrator();
  if (!administrator && process.argv.some(arg => arg.startsWith('--admin-shell='))) {
    throw new Error('The administrator session was not granted administrator privileges.');
  }
  if (administrator) {
    adminProfileDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'plain-terminal-admin-'));
    app.setPath('userData', adminProfileDirectory);
    app.setPath('sessionData', adminProfileDirectory);
  }
} catch (error) {
  startupError = error;
}
app.whenReady().then(() => {
  if (startupError) {
    dialog.showErrorBox('Plain Terminal', startupError.message);
    app.quit();
    return;
  }
  nativeTheme.themeSource = 'dark';
  createWindow();
});
app.on('quit', () => {
  if (!adminProfileDirectory) return;
  try { fs.rmSync(adminProfileDirectory, { recursive: true, force: true }); }
  catch (error) { console.warn('Temporary profile cleanup:', error.message); }
});
app.on('will-quit', closeAll);
app.on('window-all-closed', () => app.quit());
