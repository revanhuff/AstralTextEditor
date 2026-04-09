// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Window Controls
    minimize: () => ipcRenderer.send('window-min'),
    maximize: () => ipcRenderer.send('window-max'),
    close: () => ipcRenderer.send('window-close'),

    //Existing session and file code
    saveSession: (paths) => ipcRenderer.send('save-session', paths),
    getSession: () => ipcRenderer.invoke('get-session'),
    saveExplorerState: (state) => ipcRenderer.send('save-explorer-state', state),
    getExplorerState: () => ipcRenderer.invoke('get-explorer-state'),
    openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
    saveFile: (path, content) => ipcRenderer.invoke('file:save', path, content),
    saveFileAs: (content) => ipcRenderer.invoke('file:saveAs', content),
    readFilePath: (path) => ipcRenderer.invoke('file:readFromPath', path),

    //File explorer stuff
    selectFolder: () => ipcRenderer.invoke('dialog:openDirectory'),
    getDirectoryTree: (path) => ipcRenderer.invoke('get-directory-tree', path), 
});

contextBridge.exposeInMainWorld('lsp', {
  start:     (rootPath) => ipcRenderer.invoke('lsp:start', rootPath),
  send:      (msg)      => ipcRenderer.send('lsp:send', msg),
  stop:      ()         => ipcRenderer.send('lsp:stop'),
  onMessage: (cb)       => ipcRenderer.on('lsp:message', (_, msg) => cb(msg)),
});

contextBridge.exposeInMainWorld('pty', {
  spawn: () => ipcRenderer.send('pty-spawn'),
  write: (data) => ipcRenderer.send('pty-write', data),
  onData: (callback) => ipcRenderer.on('pty-data', (_, data) => callback(data)),
  resize: (cols, rows) => ipcRenderer.send('pty-resize', { cols, rows })
});