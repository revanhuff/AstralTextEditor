// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Window Controls (The new part)
    minimize: () => ipcRenderer.send('window-min'),
    maximize: () => ipcRenderer.send('window-max'),
    close: () => ipcRenderer.send('window-close'),

    // Your existing session and file code
    saveSession: (paths) => ipcRenderer.send('save-session', paths),
    getSession: () => ipcRenderer.invoke('get-session'),
    openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
    saveFile: (path, content) => ipcRenderer.invoke('file:save', path, content),
    saveFileAs: (content) => ipcRenderer.invoke('file:saveAs', content),
    readFilePath: (path) => ipcRenderer.invoke('file:readFromPath', path)
});