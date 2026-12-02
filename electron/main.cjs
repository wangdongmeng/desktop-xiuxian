const { app, BrowserWindow, ipcMain, screen, globalShortcut, Tray, Menu, nativeImage, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow = null;
let tray = null;
let currentMode = 'full';
let isQuitting = false;
let isClickThrough = false;
let steamClient = null;
let steamAppId = null;

function resolveSteamAppId() {
  const candidates = [
    path.join(process.resourcesPath || '', 'steam_appid.txt'),
    path.join(__dirname, '../steam_appid.txt'),
  ];
  for (const p of candidates) {
    try {
      if (p && fs.existsSync(p)) {
        const parsed = parseInt(fs.readFileSync(p, 'utf-8').trim(), 10);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    } catch {
      // ignore
    }
  }
  return 480;
}

function initSteamworks() {
  try {
    const steamworks = require('steamworks.js');
    const appId = resolveSteamAppId();
    steamAppId = appId;
    steamClient = steamworks.init(appId);
    if (typeof steamworks.electronEnableSteamOverlay === 'function') {
      steamworks.electronEnableSteamOverlay();
    }
    console.log(`[Steam] Connected (AppID: ${appId}, Player: ${steamClient.localplayer.getName()})`);
  } catch (err) {
    steamClient = null;
    console.log('[Steam] Standalone / offline mode:', err?.message || 'Steam client not running');
  }
}

const FULL_SIZE = { width: 1080, height: 690 };
const BAR_SIZE = { width: 760, height: 124 };

function getSaveDir() {
  const dir = path.join(app.getPath('userData'), 'saves');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getSaveFilePath() {
  return path.join(getSaveDir(), 'save.json');
}

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadWindowState() {
  try {
    const p = getWindowStatePath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8'));
    }
  } catch {
    // ignore corrupted window state
  }
  return {};
}

function saveWindowState(patch) {
  try {
    const cur = loadWindowState();
    fs.writeFileSync(getWindowStatePath(), JSON.stringify({ ...cur, ...patch }, null, 2), 'utf-8');
  } catch {
    // ignore
  }
}

function isPointVisibleOnAnyDisplay(x, y, width, height) {
  const displays = screen.getAllDisplays();
  return displays.some((d) => {
    const wa = d.workArea;
    return x + width > wa.x + 40 && x < wa.x + wa.width - 40 && y + height > wa.y + 20 && y < wa.y + wa.height - 20;
  });
}

function applyClickThrough(enabled) {
  isClickThrough = Boolean(enabled) && currentMode === 'bar';
  if (!mainWindow) return isClickThrough;
  mainWindow.setIgnoreMouseEvents(isClickThrough, { forward: true });
  mainWindow.webContents.send('window:click-through-changed', isClickThrough);
  return isClickThrough;
}

function positionBarWindow(win, overrideOpts) {
  const saved = { ...loadWindowState(), ...(overrideOpts || {}) };
  const scale = [0.85, 1, 1.15].includes(saved.barScale) ? saved.barScale : 1;
  const anchor = saved.barAnchor || 'bottom';
  const w = Math.round(BAR_SIZE.width * scale);
  const h = Math.round(BAR_SIZE.height * scale);

  if (win.webContents) {
    win.webContents.setZoomFactor(scale);
  }

  if (
    anchor === 'free' &&
    typeof saved.barX === 'number' &&
    typeof saved.barY === 'number' &&
    isPointVisibleOnAnyDisplay(saved.barX, saved.barY, w, h)
  ) {
    win.setBounds({ x: saved.barX, y: saved.barY, width: w, height: h }, true);
    return;
  }

  const displays = screen.getAllDisplays();
  const idx = typeof saved.barDisplayIndex === 'number' ? saved.barDisplayIndex : -1;
  const display = displays[idx] || screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workArea;

  let barX = Math.round(x + (width - w) / 2);
  let barY = Math.round(y + height - h - 10);

  if (anchor === 'top') {
    barY = Math.round(y + 10);
  } else if (anchor === 'bottom-left') {
    barX = Math.round(x + 12);
    barY = Math.round(y + height - h - 10);
  } else if (anchor === 'bottom-right') {
    barX = Math.round(x + width - w - 12);
    barY = Math.round(y + height - h - 10);
  }

  win.setBounds({ x: barX, y: barY, width: w, height: h }, true);
}

function positionFullWindow(win) {
  if (win.webContents) {
    win.webContents.setZoomFactor(1);
  }
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workArea;
  const fullX = Math.round(x + (width - FULL_SIZE.width) / 2);
  const fullY = Math.round(y + (height - FULL_SIZE.height) / 2);
  win.setBounds({ x: fullX, y: fullY, width: FULL_SIZE.width, height: FULL_SIZE.height }, true);
}

function switchWindowMode(mode) {
  if (!mainWindow) return currentMode;
  currentMode = mode === 'bar' ? 'bar' : 'full';
  if (currentMode === 'bar') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    mainWindow.setResizable(false);
    mainWindow.setAlwaysOnTop(true, process.platform === 'darwin' ? 'floating' : 'screen-saver');
    if (process.platform === 'darwin') {
      mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    }
    positionBarWindow(mainWindow);
  } else {
    applyClickThrough(false);
    mainWindow.setResizable(true);
    mainWindow.setMinimumSize(940, 620);
    mainWindow.setAlwaysOnTop(false);
    if (process.platform === 'darwin') {
      mainWindow.setVisibleOnAllWorkspaces(false);
    }
    positionFullWindow(mainWindow);
  }
  mainWindow.show();
  return currentMode;
}

function createTray() {
  const iconCandidate = path.join(__dirname, '../dist/app-icon.jpg');
  let icon = fs.existsSync(iconCandidate)
    ? nativeImage.createFromPath(iconCandidate).resize({ width: 18, height: 18 })
    : nativeImage.createEmpty();

  const isZh = (app.getLocale() || 'zh').toLowerCase().startsWith('zh');
  tray = new Tray(icon);
  tray.setToolTip(
    isZh
      ? '桌面修仙录 · 按 Cmd/Ctrl+Shift+X 快速隐身'
      : 'Desktop Xiuxian · Cmd/Ctrl+Shift+X Boss Key'
  );
  if (process.platform === 'darwin') {
    tray.setTitle('仙');
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: isZh
        ? '显示 / 隐藏（老板键 Cmd/Ctrl+Shift+X）'
        : 'Show / Hide (Boss Key Cmd/Ctrl+Shift+X)',
      click: () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible()) mainWindow.hide();
        else mainWindow.show();
      },
    },
    {
      label: isZh
        ? '切换幽灵穿透（防误触 Cmd/Ctrl+Shift+T）'
        : 'Toggle Ghost Click-Through (Cmd/Ctrl+Shift+T)',
      click: () => {
        if (!mainWindow || currentMode !== 'bar') return;
        applyClickThrough(!isClickThrough);
      },
    },
    { type: 'separator' },
    {
      label: isZh ? '打开存档目录 (Steam Cloud)' : 'Open Save Folder (Steam Cloud)',
      click: () => shell.openPath(getSaveDir()),
    },
    { type: 'separator' },
    {
      label: isZh ? '退出《桌面修仙录》' : 'Quit Desktop Xiuxian',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) mainWindow.focus();
    else mainWindow.show();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: FULL_SIZE.width,
    height: FULL_SIZE.height,
    minWidth: 940,
    minHeight: 620,
    transparent: true,
    frame: false,
    resizable: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Remember Desktop Slacking Bar dragged position automatically!
  mainWindow.on('moved', () => {
    if (!mainWindow || currentMode !== 'bar') return;
    const [x, y] = mainWindow.getPosition();
    saveWindowState({ barX: x, barY: y });
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && process.platform === 'darwin') {
      // Allow clean close when clicking custom close button, handled via IPC
    }
    void e;
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

ipcMain.handle('window:set-mode', (_event, mode) => switchWindowMode(mode));

ipcMain.handle('window:set-bar-options', (_event, opts) => {
  const patch = {};
  if (opts && typeof opts.anchor === 'string') patch.barAnchor = opts.anchor;
  if (opts && typeof opts.scale === 'number') patch.barScale = opts.scale;
  if (opts && typeof opts.displayIndex === 'number') patch.barDisplayIndex = opts.displayIndex;
  saveWindowState(patch);
  if (mainWindow && currentMode === 'bar') {
    positionBarWindow(mainWindow, patch);
  }
  return true;
});

ipcMain.handle('window:set-click-through', (_event, enabled) => applyClickThrough(enabled));

ipcMain.handle('window:get-displays', () => {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, index) => ({
    index,
    isPrimary: d.id === primaryId,
    width: d.bounds.width,
    height: d.bounds.height,
    label: d.id === primaryId ? `主屏 (${d.bounds.width}×${d.bounds.height})` : `副屏 ${index + 1} (${d.bounds.width}×${d.bounds.height})`,
  }));
});

ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window:toggle-maximize', () => {
  if (!mainWindow || currentMode !== 'full') return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
    return false;
  } else {
    mainWindow.maximize();
    return true;
  }
});

ipcMain.handle('window:hide-to-tray', () => {
  mainWindow?.hide();
});

ipcMain.handle('window:close', () => {
  isQuitting = true;
  mainWindow?.close();
});

ipcMain.handle('window:toggle-visibility', () => {
  if (!mainWindow) return false;
  if (mainWindow.isVisible()) {
    mainWindow.hide();
    return false;
  } else {
    mainWindow.show();
    return true;
  }
});

// Local file persistence + Steam Cloud sync
ipcMain.handle('save:write', (_event, jsonString) => {
  try {
    const filePath = getSaveFilePath();
    if (fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, `${filePath}.bak`);
    }
    fs.writeFileSync(filePath, jsonString, 'utf-8');
    if (steamClient?.cloud?.isEnabledForApp?.()) {
      try {
        steamClient.cloud.writeFile('save.json', jsonString);
      } catch {
        // ignore cloud transient error; local save already succeeded
      }
    }
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('save:read', () => {
  try {
    const filePath = getSaveFilePath();
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf-8');
    }
    if (steamClient?.cloud?.isEnabledForApp?.() && steamClient.cloud.fileExists?.('save.json')) {
      return steamClient.cloud.readFile('save.json');
    }
  } catch {
    // fallback
  }
  return null;
});

ipcMain.handle('save:open-folder', () => {
  shell.openPath(getSaveDir());
  return getSaveDir();
});

// Real Steamworks Achievement & Status Bridge
ipcMain.handle('steam:unlock-achievement', (_event, achId) => {
  if (!steamClient?.achievement) return false;
  try {
    return Boolean(steamClient.achievement.activate(achId));
  } catch {
    return false;
  }
});

ipcMain.handle('steam:status', () => {
  if (!steamClient) {
    return { connected: false, appId: steamAppId, playerName: null };
  }
  try {
    return {
      connected: true,
      appId: steamAppId,
      playerName: steamClient.localplayer.getName(),
    };
  } catch {
    return { connected: false, appId: steamAppId, playerName: null };
  }
});

app.whenReady().then(() => {
  initSteamworks();
  createWindow();
  createTray();

  globalShortcut.register('CommandOrControl+Shift+X', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
    }
  });

  globalShortcut.register('CommandOrControl+Shift+T', () => {
    if (!mainWindow || currentMode !== 'bar') return;
    applyClickThrough(!isClickThrough);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else mainWindow?.show();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
