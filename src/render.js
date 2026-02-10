//This uses monaco editor

const { ipcRenderer } = require('electron');
const path = require('path');
const url = require('url');

//Import the loader directly
const amdLoader = require('../node_modules/monaco-editor/min/vs/loader.js');
const amdRequire = amdLoader.require;

const loadFileBtn = document.getElementById('openFile');
const saveFileBtn = document.getElementById('saveFile');

let editorInstance;

//Converts system file path to a path that monaco is able to use.
function uriFromPath(_path) {
    return url.pathToFileURL(path.resolve(_path)).href;
}

//looks in the node_modules folder relative to where this script is running.
amdRequire.config({
    baseUrl: uriFromPath(path.join(__dirname, '../node_modules/monaco-editor/min'))
});

// workaround monaco-css not understanding the environment
self.module = undefined;

//Draws editor within the editor dev
amdRequire(['vs/editor/editor.main'], function() {
    editorInstance = monaco.editor.create(document.getElementById('editor'), {
        value: '// Ready to edit...', 
        language: 'javascript',
        theme: 'vs-dark', // Dark mode by default
        automaticLayout: true // Handles resizing
    });
});


loadFileBtn.onclick = loadFile;
saveFileBtn.onclick = saveFile;


async function loadFile() {
    console.log('Opening file:');
    
    // Invoke the main process to open the dialog
    const fileData = await ipcRenderer.invoke('dialog:openFile');
    
    // If the user didn't cancel the dialog, fileData will contain the content
    if (fileData) {     
        if (editorInstance) {
            editorInstance.setValue(fileData.content);
        }
    }
}

async function saveFile() {
    if (!editorInstance) return;

    const textToSave = editorInstance.getValue(); // Get the current text from the editor
    
    if (!textToSave) {
        console.log("Nothing to save");
        return;
    }

    const success = await ipcRenderer.invoke('dialog:saveFile', textToSave);
    
    if (success) {
        console.log('File saved successfully!');
    } else {
        console.log('Save cancelled or failed.');
    }
}
