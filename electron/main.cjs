const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');

let mainWindow = null;

function getWindowStatePayload(win) {
  return {
    isMaximized: win.isMaximized(),
    isFullScreen: win.isFullScreen(),
    isKiosk: win.isKiosk(),
  };
}

function broadcastWindowState(win) {
  if (!win || win.isDestroyed()) return;
  win.webContents.send('window:state-changed', getWindowStatePayload(win));
}

function createWindow() {
  // Remove default OS application menu for clean, borderless trading terminal chrome
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 880,
    minWidth: 1100,
    minHeight: 680,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#070A0F',
    title: 'Chartly — Local Trading Terminal',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (process.argv.includes('--kiosk')) {
      mainWindow.setKiosk(true);
    } else if (process.argv.includes('--fullscreen')) {
      mainWindow.setFullScreen(true);
    }
    broadcastWindowState(mainWindow);
  });

  // Notify renderer on all window state changes
  ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen'].forEach((evt) => {
    mainWindow.on(evt, () => broadcastWindowState(mainWindow));
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC handlers for frameless controls, borderless Fullscreen & Kiosk mode
ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window:toggle-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
  broadcastWindowState(mainWindow);
});

ipcMain.handle('window:close', () => {
  mainWindow?.close();
});

ipcMain.handle('window:toggle-fullscreen', () => {
  if (!mainWindow) return false;
  if (mainWindow.isKiosk()) {
    mainWindow.setKiosk(false);
  }
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  broadcastWindowState(mainWindow);
  return next;
});

ipcMain.handle('window:toggle-kiosk', () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isKiosk();
  mainWindow.setKiosk(next);
  broadcastWindowState(mainWindow);
  return next;
});

ipcMain.handle('window:exit-kiosk-or-fullscreen', () => {
  if (!mainWindow) return;
  if (mainWindow.isKiosk()) mainWindow.setKiosk(false);
  if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
  broadcastWindowState(mainWindow);
});

ipcMain.handle('window:get-state', () => {
  if (!mainWindow) {
    return { isMaximized: false, isFullScreen: false, isKiosk: false };
  }
  return getWindowStatePayload(mainWindow);
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
