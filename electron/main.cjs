const { app, BrowserWindow, ipcMain, dialog, shell, Menu, Tray, nativeImage } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');
const { startEmbeddedServer, stopEmbeddedServer, getServerPort } = require('./server-bridge.cjs');

// Allow file access for ES modules
app.commandLine.appendSwitch('allow-file-access-from-files');

// Set Application User Model ID so Windows taskbar displays our custom BrandLogo icon
if (process.platform === 'win32') {
  app.setAppUserModelId('com.cargoms.desktop');
}

let mainWindow = null;
let tray = null;
const IS_DEV = !app.isPackaged;
const CLOUD_WEB_URL = 'https://cargo-ms.vercel.app';

// ─── Single Instance Lock ────────────────────────────
// Prevent multiple instances; if a second instance launches, focus the existing window
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  // Another instance is already running, quit this one immediately
  app.quit();
} else {
  app.on('second-instance', () => {
    // Someone tried to launch a second instance – focus our existing window
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getAppIcon() {
  const candidatePaths = [
    path.join(__dirname, '..', 'assets', 'icon.ico'),
    path.join(__dirname, '..', 'assets', 'icon.png'),
    path.join(process.resourcesPath, 'assets', 'icon.ico'),
    path.join(process.resourcesPath, 'assets', 'icon.png'),
  ];
  for (const p of candidatePaths) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {}
  }
  return null;
}

/**
 * Create the main application window.
 */
async function createWindow() {
  const iconPath = getAppIcon();

  const windowOpts = {
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'CargoMS Desktop - Logistics OS',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
    },
    show: true,
    backgroundColor: '#0f172a',
  };

  if (iconPath) {
    windowOpts.icon = iconPath;
  }

  mainWindow = new BrowserWindow(windowOpts);

  if (process.platform === 'win32' && iconPath) {
    try {
      mainWindow.setIcon(iconPath);
    } catch (err) {
      console.warn('[Main] Failed to set window icon:', err.message);
    }
  }

  // Ensure window is focused once shown
  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  const localDistPath = path.join(__dirname, '..', 'client', 'dist', 'index.html');

  // Support F12 / Ctrl+Shift+I anytime
  mainWindow.webContents.on('before-input-event', (_event, input) => {
    if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      mainWindow.webContents.toggleDevTools();
    }
  });

  // Log load failure safely without infinite reload loops
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (errorCode === -3) return; // ERR_ABORTED is normal on navigation/redirects
    if (!isMainFrame) return; // Ignore failures for subresources
    console.error(`[Main] Main frame failed to load (${errorCode}): ${errorDescription} - URL: ${validatedURL}`);
  });

  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    console.log(`[Renderer Console] ${message} (${sourceId}:${line})`);
  });

  // DevTools available via F12 / Ctrl+Shift+I / View menu (not auto-opened in production)

  // Start embedded local Express server with SQLite on an available local port
  const serverPromise = startEmbeddedServer().catch((err) => {
    console.error('[Main] Embedded server startup error:', err);
    return null;
  });

  // Helper to inject the local API URL into renderer window
  const injectApiUrl = (port) => {
    if (mainWindow && !mainWindow.isDestroyed() && port) {
      mainWindow.webContents.executeJavaScript(`
        window.__ELECTRON_API_PORT__ = ${port};
        window.__ELECTRON_API_URL__ = 'http://localhost:${port}/api';
      `).catch(() => {});
    }
  };

  serverPromise.then((port) => {
    if (port) injectApiUrl(port);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    const currentPort = getServerPort();
    if (currentPort) {
      injectApiUrl(currentPort);
    }
  });

  // Load the app: dev mode uses localhost:5173; production uses local pre-built bundle for 100% offline support
  const isDevWithVite = process.argv.includes('--dev') || process.env.ELECTRON_DEV === '1';

  if (isDevWithVite) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    // Packaged / Offline Desktop: load local bundled files from disk
    if (fs.existsSync(localDistPath)) {
      mainWindow.loadFile(localDistPath);
    } else {
      console.warn('[Main] Local dist not found at ' + localDistPath + ', loading cloud URL');
      mainWindow.loadURL(CLOUD_WEB_URL);
    }
  }

  // Security: Restrict new windows and open external URLs in OS default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
      if (!url.includes('cargo-ms.vercel.app') && !url.includes('cargo-ms.onrender.com')) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  // Security: Prevent in-app navigation away from application bundle or cloud app
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsedUrl = new URL(navigationUrl);
      const isAllowedOrigin =
        (IS_DEV && parsedUrl.host === 'localhost:5173') ||
        parsedUrl.protocol === 'file:' ||
        parsedUrl.host.includes('cargo-ms.vercel.app') ||
        parsedUrl.host.includes('cargo-ms.onrender.com');

      if (!isAllowedOrigin) {
        event.preventDefault();
        if (navigationUrl.startsWith('http:') || navigationUrl.startsWith('https:')) {
          shell.openExternal(navigationUrl);
        }
      }
    } catch {
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * Create system tray icon.
 */
function createTray() {
  try {
    const iconPath = getAppIcon();
    let trayIcon = nativeImage.createEmpty();
    if (iconPath) {
      try {
        trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
      } catch {}
    }

    tray = new Tray(trayIcon);
    tray.setToolTip('CargoMS Desktop');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open CargoMS',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
} catch (err) {
    console.warn('[Main] Failed to create system tray:', err.message);
  }
}

/**
 * Set up application menu.
 */
function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New Document',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            mainWindow?.webContents.executeJavaScript(`window.location.hash = '#/new'`);
          },
        },
        { type: 'separator' },
        {
          label: 'Settings',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            mainWindow?.webContents.executeJavaScript(`window.location.hash = '#/settings'`);
          },
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About CargoMS Desktop',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About CargoMS Desktop',
              message: `CargoMS Desktop v${app.getVersion()}`,
              detail: 'Enterprise Cargo Document Management & Billing Software\n\n© 2026 CargoMS. All rights reserved.',
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ─── IPC Handlers (called from preload.cjs) ─────────

// Native file dialog: select folder
ipcMain.handle('dialog:selectFolder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Choose Document Storage Folder',
  });
  return result.canceled ? null : result.filePaths[0];
});

// Open a file with the default OS application (safeguarded against executable execution)
ipcMain.handle('shell:openFile', async (_event, filePath) => {
  if (!filePath || typeof filePath !== 'string') return;
  const ext = path.extname(filePath).toLowerCase();
  const dangerousExts = ['.exe', '.bat', '.cmd', '.ps1', '.vbs', '.js', '.msi', '.com', '.reg', '.wsf', '.scr'];
  if (dangerousExts.includes(ext)) {
    console.warn(`[Electron] Blocked opening potentially harmful file: ${filePath}`);
    return;
  }
  return shell.openPath(filePath);
});

// Reveal a file in Windows Explorer / macOS Finder
ipcMain.handle('shell:showInFolder', async (_event, filePath) => {
  shell.showItemInFolder(filePath);
});

// Get the current API port
ipcMain.handle('app:getApiPort', () => {
  return getServerPort();
});

// Synchronous API port lookup for instant preload initialization
ipcMain.on('app:getApiPortSync', (event) => {
  event.returnValue = getServerPort() || 0;
});

// Get app version
ipcMain.handle('app:getVersion', () => {
  return app.getVersion();
});

// Get app data path (for SQLite, config, etc.)
ipcMain.handle('app:getDataPath', () => {
  return app.getPath('userData');
});

// ─── Auto-Updater (Method 1: GitHub Releases) ─────────

function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

// Flag set when user explicitly requests seamless one-click "Update & Restart"
let pendingAutoInstallAfterDownload = false;
let isCleanlyExiting = false;

async function performSilentRestartAndInstall() {
  if (IS_DEV) {
    return { success: false, isDev: true, message: 'Auto-install runs only in packaged builds.' };
  }
  console.log('[AutoUpdater] Preparing silent install & auto-restart...');
  sendToRenderer('updater:status', {
    status: 'installing',
    message: 'Stopping local services and restarting to apply update...',
  });

  app.isQuitting = true;
  isCleanlyExiting = true;

  try {
    await stopEmbeddedServer();
  } catch (err) {
    console.warn('[AutoUpdater] Warning while stopping embedded server:', err?.message || err);
  }

  // Defer slightly so IPC message reaches renderer before exit; silent=true, forceRunAfter=true
  setTimeout(() => {
    autoUpdater.quitAndInstall(true, true);
  }, 150);
  return { success: true };
}

function setupAutoUpdater() {
  autoUpdater.logger = console;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    console.log('[AutoUpdater] Checking for updates on GitHub Releases...');
    sendToRenderer('updater:status', { status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    console.log('[AutoUpdater] Update available:', info?.version);
    sendToRenderer('updater:status', {
      status: 'available',
      version: info?.version,
      releaseNotes: info?.releaseNotes,
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    pendingAutoInstallAfterDownload = false;
    console.log('[AutoUpdater] Application is up-to-date.');
    sendToRenderer('updater:status', {
      status: 'not-available',
      version: app.getVersion(),
    });
  });

  autoUpdater.on('download-progress', (progressObj) => {
    sendToRenderer('updater:status', {
      status: 'downloading',
      percent: Math.round(progressObj.percent || 0),
      transferred: progressObj.transferred,
      total: progressObj.total,
      bytesPerSecond: progressObj.bytesPerSecond,
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log('[AutoUpdater] Update downloaded successfully:', info?.version);
    sendToRenderer('updater:status', {
      status: 'downloaded',
      version: info?.version,
    });
    if (pendingAutoInstallAfterDownload) {
      pendingAutoInstallAfterDownload = false;
      performSilentRestartAndInstall();
    }
  });

  autoUpdater.on('error', (err) => {
    pendingAutoInstallAfterDownload = false;
    console.warn('[AutoUpdater] Error checking/downloading update:', err?.message || err);
    sendToRenderer('updater:status', {
      status: 'error',
      error: err?.message || 'Failed to check for updates',
    });
  });
}

// IPC Handlers for Auto-Updater
ipcMain.handle('updater:check', async () => {
  if (IS_DEV) {
    return {
      success: true,
      isDev: true,
      message: 'Running in development mode. Auto-update checks activate in the packaged installer (.exe).',
    };
  }
  try {
    const result = await autoUpdater.checkForUpdates();
    return { success: true, updateInfo: result?.updateInfo };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// One-click download & automatic restart (no extra clicks required)
ipcMain.handle('updater:downloadAndRestart', async () => {
  if (IS_DEV) {
    return {
      success: true,
      isDev: true,
      message: 'Running in development mode. Auto-update activates in the packaged installer (.exe).',
    };
  }
  try {
    pendingAutoInstallAfterDownload = true;
    const result = await autoUpdater.checkForUpdates();
    if (!result?.updateInfo) {
      pendingAutoInstallAfterDownload = false;
    }
    return { success: true, updateInfo: result?.updateInfo };
  } catch (err) {
    pendingAutoInstallAfterDownload = false;
    return { success: false, error: err.message };
  }
});

ipcMain.handle('updater:quitAndInstall', async () => {
  return performSilentRestartAndInstall();
});

// ─── App Lifecycle ───────────────────────────────────

app.whenReady().then(async () => {
  createMenu();
  createTray();
  setupAutoUpdater();
  await createWindow();

  // Background update check in packaged app (runs 8s after launch)
  if (!IS_DEV) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((err) => {
        console.log('[AutoUpdater] Background check notification:', err.message);
      });
    }, 8000);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', (event) => {
  app.isQuitting = true;
  if (isCleanlyExiting) return;
  event.preventDefault();
  isCleanlyExiting = true;
  stopEmbeddedServer()
    .catch(() => {})
    .finally(() => {
      app.quit();
    });
});
