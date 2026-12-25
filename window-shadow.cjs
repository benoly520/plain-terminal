const path = require('node:path');

// A transparent owned window can paint outside the main HWND's clipped region.
// Its center is empty: never tint the terminal or the desktop behind it.
function attachWindowShadow(owner, BrowserWindow) {
  const shadow = new BrowserWindow({
    parent: owner, show: false, frame: false, transparent: true,
    backgroundColor: '#00000000', backgroundMaterial: 'none',
    hasShadow: false, roundedCorners: false, focusable: false, skipTaskbar: true,
    resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, acceptFirstMouse: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  shadow.setIgnoreMouseEvents(true);
  let ready = false;
  let lastBounds;
  function sync() {
    if (!ready || owner.isDestroyed() || shadow.isDestroyed()) return;
    if (!owner.isVisible() || owner.isMinimized() || owner.isMaximized() || owner.isFullScreen()) {
      if (shadow.isVisible()) shadow.hide();
      lastBounds = undefined;
      return;
    }
    const { x, y, width, height } = owner.getBounds();
    const bounds = `${x},${y},${width},${height}`;
    if (lastBounds !== bounds) {
      // Keep this padding in sync with the transparent inset in window-shadow.html.
      const padding = 30;
      shadow.setBounds({ x: x - padding, y: y - padding, width: width + 2 * padding, height: height + 2 * padding });
      lastBounds = bounds;
    }
    if (!shadow.isVisible()) shadow.showInactive();
  }
  const events = ['show', 'hide', 'move', 'resize', 'maximize', 'unmaximize', 'minimize', 'restore', 'enter-full-screen', 'leave-full-screen'];
  for (const event of events) owner.on(event, sync);
  owner.once('closed', () => {
    for (const event of events) owner.off(event, sync);
    if (!shadow.isDestroyed()) shadow.destroy();
  });
  shadow.once('ready-to-show', () => { ready = true; sync(); });
  shadow.loadFile(path.join(__dirname, 'window-shadow.html')).catch(error => {
    console.error('Window shadow:', error.message);
    if (!shadow.isDestroyed()) shadow.destroy();
  });
}
module.exports = { attachWindowShadow };
