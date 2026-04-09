const { app, BrowserWindow, ipcMain, dialog, Menu, screen } = require('electron');
const windowStateKeeper = require('electron-window-state');
const path = require('node:path');
const fs = require('fs').promises;
const { readdir, stat} = require('fs').promises;
const Store = require('electron-store');
const store = new (Store.default || Store)();
const os = require('os');
const pty = require('node-pty');
const { spawn } = require('child_process');

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
  app.quit();
}

let ptyProcess;
let mainWindow;

// ── clangd / LSP ──────────────────────────────────────────────────────────────
let clangdProcess = null;
let lspBuffer = '';

function parseLspMessages(chunk) {
  lspBuffer += chunk;
  const messages = [];
  while (true) {
    const sep = lspBuffer.indexOf('\r\n\r\n');
    if (sep === -1) break;
    const header = lspBuffer.substring(0, sep);
    const match = /Content-Length: (\d+)/.exec(header);
    if (!match) { lspBuffer = ''; break; }
    const len = parseInt(match[1]);
    const bodyStart = sep + 4;
    if (lspBuffer.length < bodyStart + len) break;
    const body = lspBuffer.substring(bodyStart, bodyStart + len);
    lspBuffer = lspBuffer.substring(bodyStart + len);
    try { messages.push(JSON.parse(body)); } catch {}
  }
  return messages;
}

function sendToClangd(msg) {
  if (!clangdProcess?.stdin?.writable) return;
  const text = JSON.stringify(msg);
  clangdProcess.stdin.write(`Content-Length: ${Buffer.byteLength(text, 'utf8')}\r\n\r\n${text}`);
}

ipcMain.handle('lsp:start', async (_event, rootPath) => {
  if (clangdProcess) return true;
  try {
    clangdProcess = spawn('clangd', [
      '--background-index',         // Index whole project for cross-file completions
      '--all-scopes-completion',    // Suggest symbols from other files/namespaces
      '--completion-style=detailed',// Show full signatures in the completion list
      '--clang-tidy',
      '--log=error',
    ], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: rootPath || undefined,
    });
    clangdProcess.stdout.on('data', (data) => {
      for (const msg of parseLspMessages(data.toString('utf8'))) {
        mainWindow?.webContents.send('lsp:message', msg);
      }
    });
    clangdProcess.stderr.on('data', (d) => console.log('[clangd]', d.toString().trimEnd()));
    clangdProcess.on('exit', () => { clangdProcess = null; lspBuffer = ''; });
    return true;
  } catch (e) {
    console.error('[clangd] failed to start:', e.message);
    return false;
  }
});

ipcMain.on('lsp:send', (_, msg) => sendToClangd(msg));

ipcMain.on('lsp:stop', () => {
  clangdProcess?.kill();
  clangdProcess = null;
  lspBuffer = '';
});

const createWindow = () => {

  const primaryDisplay = screen.getPrimaryDisplay()
  const { width, height } = primaryDisplay.workAreaSize

  //load the previous window state
  let mainWindowState = windowStateKeeper({
    defaultWidth: Math.floor(width),
    defaultHeight: Math.floor(height)
  });


  // Create the browser window.
  mainWindow = new BrowserWindow({
    x: mainWindowState.x,
    y: mainWindowState.y,
    width: mainWindowState.width,
    height: mainWindowState.height,
    icon: path.join(__dirname, '../assets/tempLogo.png'),
    frame:false,
    title: 'Astral',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: true,
    },
  });

  // For Linux/Wayland specifically:
  if (process.platform == 'linux') {
      app.setName('Astral');
  }

  mainWindowState.manage(mainWindow);

  // and load the index.html of the app.
  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // Open the DevTools.
  //mainWindow.webContents.openDevTools();

  //Get rid of the application menu (MenuBar)
  Menu.setApplicationMenu(null);

  ipcMain.on('window-min', () => {
      if (mainWindow) mainWindow.minimize();
  });

  ipcMain.on('window-max', () => {
      if (!mainWindow) return;
      if (mainWindow.isMaximized()) {
          mainWindow.unmaximize();
      } else {
          mainWindow.maximize();
      }
  });

  ipcMain.on('window-close', () => {
      if (mainWindow) mainWindow.close();
  });

  mainWindow.on('closed', () => {
    if (ptyProcess) {
      ptyProcess.kill();
      ptyProcess = null;
    }
    if (clangdProcess) {
      clangdProcess.kill();
      clangdProcess = null;
    }
    mainWindow = null;
  });
};


// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createWindow();

  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length == 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
ipcMain.handle('dialog:openFile', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog();
  if (!canceled && filePaths.length > 0) {
    try {
      // Updated to use the promise version
      const content = await fs.readFile(filePaths[0], 'utf8');
      return {
        content: content,
        path: filePaths[0]
      };
    } catch (err) {
      console.error("Error reading file:", err);
    }
  }
});


ipcMain.handle('file:save', async (event, filePath, content) => {
  try {
    console.log(`Saving ${content.length} characters to ${filePath}`);
    await fs.writeFile(filePath, content, 'utf8'); 
    return true;
  } catch (err) {
    console.error("ALARM: The file did NOT actually save!", err);
    return false;
  }
});


ipcMain.handle('file:saveAs', async (event, content) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Save File As',
    buttonLabel: 'Save',
    filters: [
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (!canceled && filePath) {
    try {
      await fs.writeFile(filePath, content, 'utf8');
      return { filePath }; // Return the path so the frontend can track it
    } catch (err) {
      console.error("Failed Save As:", err);
      return null;
    }
  }
  return null;
});



ipcMain.on('save-session', (event, paths) => {
  store.set('openFiles', paths);
});


ipcMain.handle('get-session', () => {
  return store.get('openFiles') || [];
});

ipcMain.on('save-explorer-state', (event, state) => {
  store.set('explorerState', state);
});

ipcMain.handle('get-explorer-state', () => {
  return store.get('explorerState') || null;
});

ipcMain.handle('file:readFromPath', async (event, filePath) => {
    try {
        const content = await fs.readFile(filePath, 'utf8');
        return {
            content: content,
            path: filePath
        };
    } catch (err) {
        console.error("Failed to read file for session restore:", err);
        return null; // File couldn't be opened
    }
});

// Handle pty spawn request from renderer
ipcMain.on('pty-spawn', () => {
  if (ptyProcess) return;

  const shell = process.env[os.platform() == 'win32' ? 'COMSPEC' : 'SHELL'] || 'bash';
  ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: 80,
    rows: 30,
    cwd: process.env.HOME || process.env.USERPROFILE,
    env: process.env
  });

  ptyProcess.onData(data => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('pty-data', data);
    }
  });
});

// Handle pty input from renderer
ipcMain.on('pty-write', (_, data) => {
  if (ptyProcess) {
    ptyProcess.write(data);
  }
});

// Handle resize from renderer
ipcMain.on('pty-resize', (_, { cols, rows }) => {
  if (ptyProcess) {
    ptyProcess.resize(cols, rows);
  }
});

//Create file tree
ipcMain.handle('get-directory-tree', async (event, dirPath) => {
  const name = path.basename(dirPath);
  const itemStat = await stat(dirPath);
  const item = { name, path: dirPath };

  if (itemStat.isDirectory()) {
    item.type = 'directory';
    const files = await readdir(dirPath);
    
    // Just get the immediate children info for performance
    item.children = await Promise.all(files.map(async (f) => {
      const childPath = path.join(dirPath, f);
      const childStat = await stat(childPath);
      return {
        name: f,
        path: childPath,
        type: childStat.isDirectory() ? 'directory' : 'file',
      };
    }));
  }
  return item;
});

// Open Folder Dialog
ipcMain.handle('dialog:openDirectory', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (canceled) {
    return null;
  } else {
    return filePaths[0];
  }
});