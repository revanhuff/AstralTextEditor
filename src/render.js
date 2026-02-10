//This uses monaco editor

const { ipcRenderer } = require('electron');
const path = require('path');
const url = require('url');

//Import the loader directly
const amdLoader = require('../node_modules/monaco-editor/min/vs/loader.js');
const amdRequire = amdLoader.require;

//Information about the file to later use
const fileInfo = document.getElementById('file-info');
const languageMode = document.getElementById('language-mode');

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
        fontFamily: '"JetBrains Mono", "Fira Code", monospace',
        fontSize: 16,
        fontLigatures: true,
        fontWeight: "300",
        theme: 'vs-dark', // Dark mode by default
        automaticLayout: true // Handles resizing
    });

    //Typing animation
    // ... (Inside your amdRequire callback where editorInstance is created)

let characterDecorations = [];

    editorInstance.onDidChangeModelContent((e) => {
        const lastChange = e.changes[0];
        if (!lastChange || lastChange.text === "") return; // Ignore deletions

        const range = new monaco.Range(
            lastChange.range.startLineNumber,
            lastChange.range.startColumn,
            lastChange.range.startLineNumber,
            lastChange.range.startColumn + lastChange.text.length
        );

        //Apply letter shake to just the change
        const newDecorations = [
            {
                range: range,
                options: {
                    inlineClassName: 'letter-shake'
                }
            }
        ];

        //Update decorations
        const addedDecorations = editorInstance.deltaDecorations([], newDecorations);

        //Remove animation class once its done for performance
        setTimeout(() => {
            editorInstance.deltaDecorations(addedDecorations, []);
        }, 150);
    });
});


loadFileBtn.onclick = loadFile;
saveFileBtn.onclick = saveFile;


async function loadFile() {
    console.log('Opening file:');
    
    // Invoke the main process to open the dialog
    const fileData = await ipcRenderer.invoke('dialog:openFile');

    //Only run if the user actually picked a file
    if (fileData && editorInstance) {     
        //Set the editor text
        editorInstance.setValue(fileData.content);

        //Get the extension and file name
        const fileName = fileData.path.split(/[\\/]/).pop(); // Works for both / and \ paths
        const ext = fileName.split('.').pop().toLowerCase();
        
        //Update the Status Bar
        const fileInfo = document.getElementById('file-info');
        const languageMode = document.getElementById('language-mode');
        
        if (fileInfo) fileInfo.textContent = `Editing: ${fileName}`;
        
        //Automatic Language Detection
        const langMap = { 
            'cpp': 'cpp', 
            'hpp': 'cpp', 
            'rs': 'rust', 
            'js': 'javascript', 
            'ts': 'typescript',
            'json': 'json',
            'html': 'html',
            'css': 'css'
        };

        const detectedLang = langMap[ext] || 'plaintext';
        
        if (languageMode) {
            // Make the display look nicer (e.g., 'cpp' -> 'C++')
            const displayNames = { 'cpp': 'C++', 'rust': 'Rust', 'javascript': 'JavaScript' };
            languageMode.textContent = displayNames[detectedLang] || detectedLang.toUpperCase();
        }

        //Tell Monaco to switch highlighting
        monaco.editor.setModelLanguage(editorInstance.getModel(), detectedLang);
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