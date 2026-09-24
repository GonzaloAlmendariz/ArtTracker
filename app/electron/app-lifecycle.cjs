function focusPrimaryWindow(BrowserWindow) {
  const win = BrowserWindow.getAllWindows()[0];
  if (!win) return false;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  return true;
}

function registerAppLifecycle({ app, BrowserWindow, createWindow, onBeforeQuit }) {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return false;
  }

  app.on('second-instance', () => {
    if (!focusPrimaryWindow(BrowserWindow)) createWindow();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', onBeforeQuit);
  return true;
}

module.exports = { focusPrimaryWindow, registerAppLifecycle };
