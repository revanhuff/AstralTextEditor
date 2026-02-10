//Note, consider switching textarea to monaco or codemirror at some point.

const { ipcRenderer } = require('electron');


const loadFileBtn = document.getElementById('openFile');
const saveFileBtn = document.getElementById('saveFile');
const editor = document.getElementById('editor');

loadFileBtn.onclick = loadFile;
saveFileBtn.onclick = saveFile;


async function loadFile() {
    console.log('Opening file:');
    
    // Invoke the main process to open the dialog
    const fileData = await ipcRenderer.invoke('dialog:openFile');
    
    // If the user didn't cancel the dialog, fileData will contain the content
    if (fileData) {     
        editor.value = fileData.content;
    }
}

async function saveFile() {
    const textToSave = editor.value; // Get the current text from the textarea
    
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