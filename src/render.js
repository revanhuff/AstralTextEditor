const { ipcRenderer } = require('electron');

//Buttons
const loadFileBtn = document.getElementById('openFile');
loadFileBtn.onclick = loadFile;


async function loadFile() {
    console.log('Button Pressed');
    
    // Invoke the main process to open the dialog
    const fileData = await ipcRenderer.invoke('dialog:openFile');
    
    // If the user didn't cancel the dialog, fileData will contain the content
    if (fileData) {
        let display = document.getElementById('file-content');
        if (!display) {
            display = document.createElement('pre');
            display.id = 'file-content';
            document.body.appendChild(display);
        }
        display.textContent = fileData.content;
    }
}



