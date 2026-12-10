const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

app.commandLine.appendSwitch('proxy-bypass-list', '127.0.0.1,localhost,::1');

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('no-sandbox');
  app.commandLine.appendSwitch('disable-gpu-sandbox');

  // Suppress harmless Linux Mesa/OpenGL VSync driver diagnostic messages
  app.commandLine.appendSwitch('log-level', '3');

  // Force X11 on Linux to prevent Wayland GTK print dialog crashes (Broken pipe)
  delete process.env.WAYLAND_DISPLAY;
  app.commandLine.appendSwitch('ozone-platform', 'x11');
}

let mainWindow = null;

function getAppFilePath(relativeSubpath) {
  const candidatePaths = [
    path.join(__dirname, relativeSubpath),
    path.join(process.resourcesPath || '', 'app', relativeSubpath),
    path.join(__dirname, '..', relativeSubpath),
    path.join(__dirname, 'resources', 'app', relativeSubpath),
    path.join(process.cwd(), 'resources', 'app', relativeSubpath),
    path.join(process.cwd(), relativeSubpath)
  ];
  for (const p of candidatePaths) {
    if (p && fs.existsSync(p)) return p;
  }
  return path.join(__dirname, relativeSubpath);
}



function createWindow() {
  const iconPath = getAppFilePath('public/logo.png');
  let preloadPath = getAppFilePath('electron/preload.cjs');
  if (!fs.existsSync(preloadPath)) {
    preloadPath = getAppFilePath('electron/preload.js');
  }

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 600,
    title: 'Durgas - POS Billing System',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: fs.existsSync(preloadPath) ? preloadPath : path.join(__dirname, 'preload.cjs')
    }
  });

  // Handle external links (e.g. WhatsApp wa.me links) to open in native desktop browser/app
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:') || url.startsWith('http:') || url.startsWith('mailto:') || url.startsWith('tel:')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  const isDev = !app.isPackaged && (process.env.NODE_ENV === 'development' || process.argv.includes('--dev') || !fs.existsSync(getAppFilePath('dist/index.html')));

  if (isDev) {
    const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:8080';
    console.log('[ELECTRON] Development mode: Connecting to Vite dev server at', devUrl);
    const loadDev = (retries = 15) => {
      mainWindow.loadURL(devUrl).catch((err) => {
        if (retries > 0) {
          console.log(`[ELECTRON] Waiting for Vite server at ${devUrl} (${retries} attempts left)...`);
          setTimeout(() => loadDev(retries - 1), 1000);
        } else {
          console.error('[ELECTRON] Failed to connect to Vite dev server:', err);
        }
      });
    };
    loadDev();
  } else {
    const indexPath = getAppFilePath('dist/index.html');
    console.log('[ELECTRON] Production mode: Loading file', indexPath);
    mainWindow.loadFile(indexPath);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('ready', () => {
  console.log('[ELECTRON] Development mode: Backend handled natively by React');
  setTimeout(createWindow, 800);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

app.on('before-quit', () => {
});

// IPC handler for printing receipts (supports silent & thermal)
ipcMain.on('print-receipt', (event, options) => {
  if (mainWindow) {
    mainWindow.webContents.print({
      silent: options?.silent || false,
      printBackground: true,
      deviceName: options?.printerName || ''
    }, (success, failureReason) => {
      if (!success) {
        console.warn('[ELECTRON] Print failed:', failureReason);
      }
    });
  }
});

// IPC handler to open external URLs (e.g. WhatsApp) in default browser or desktop app
ipcMain.on('open-external', (event, url) => {
  if (url && (url.startsWith('https:') || url.startsWith('http:') || url.startsWith('mailto:') || url.startsWith('tel:'))) {
    shell.openExternal(url).catch((err) => {
      console.warn('[ELECTRON] Failed to open external URL:', err);
    });
  }
});


