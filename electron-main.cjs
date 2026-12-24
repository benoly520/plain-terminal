const { app, BrowserWindow, ipcMain, nativeTheme, dialog } = require('electron');
const path = require('node:path');
const { spawnSession } = require('./windows-pty.cjs');
let mainWindow;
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
    backgroundColor: '#00000000', backgroundMaterial: 'acrylic',
    title: 'Plain Terminal', titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#d7e5e4', height: 42 },
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', event => event.preventDefault());
  mainWindow.webContents.on('render-process-gone', closeAll);
  mainWindow.on('close', event => {
    if (sessions.size && dialog.showMessageBoxSync(mainWindow, { type: 'question', buttons: ['取消', '退出'], defaultId: 0, cancelId: 0, message: '退出并结束所有终端会话？' }) !== 1) event.preventDefault();
  });
  mainWindow.on('closed', () => { closeAll(); mainWindow = undefined; });
  mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
}
ipcMain.handle('session:create', (event, options) => {
  if (!trusted(event)) throw new Error('Invalid sender');
  const { id, profileId, cols, rows } = options || {};
  if (typeof id !== 'string' || id.length > 100 || sessions.has(id) || !validSize(cols, rows) || sessions.size >= 64) throw new Error('无效的会话参数或会话数量已达上限。');
  const term = spawnSession(profileId, cols, rows);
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
ipcMain.handle('shell:list', () => [{ id: 'powershell', name: 'PowerShell' }, { id: 'cmd', name: '命令提示符' }, { id: 'ubuntu', name: 'Ubuntu · WSL' }]);
ipcMain.handle('app:platform', () => process.platform);
app.whenReady().then(() => { nativeTheme.themeSource = 'dark'; createWindow(); });
app.on('will-quit', closeAll);
app.on('window-all-closed', () => app.quit());
