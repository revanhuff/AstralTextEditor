const fs = require('fs');
const path = require('path');

//Buttons
const loadFileBtn = document.getElementById('openFile');
loadFileBtn.onclick = loadFile;


async function loadFile() {
    try {
        const filePath = path.join(__dirname, 'test.txt');
        const data = fs.readFileSync(filePath, 'utf8');


        let display = document.getElementById('file-content');
        if(!display) {
            display = document.createElement('pre');
            display.id = 'file-content';
            document.body.appendChild(display);
        }
        display.textContent = data;

    } catch(err) {
        console.error('Error reading file:', err)
    }
}



