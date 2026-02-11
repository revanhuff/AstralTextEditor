const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('node:path');
const fs = require('fs');

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
  app.quit();
}

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    frame:false,
    webPreferences: {
      //preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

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
};


// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createWindow();

  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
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
  if(!canceled) {
    return {
      content: fs.readFileSync(filePaths[0], 'utf8'),
      path: filePaths[0]
    };
  }
});

ipcMain.handle('dialog:saveFile', async (event, content) => {
  const {canceled, filePath} = await dialog.showSaveDialog({
    title: 'Save File',
    buttonLabel: 'Save File',
    filters: [
      { name: 'Text Files', extensions: ['txt'] },
      {name: 'All Files', extensions: ['*']}
    ]
  });

  if(!canceled && filePath) {
    try {
      fs.writeFileSync(filePath, content, 'utf8');
      return true;
    } catch (err) {
      console.error("Failed to save file:", err);
      return false;
    }
  }
  return false;
})