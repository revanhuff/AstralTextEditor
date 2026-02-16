//This uses monaco editor

//const { ipcRenderer, remote } = require('electron');
//const path = require('path');
//const url = require('url');

//Import the loader directly
//const amdLoader = require('../node_modules/monaco-editor/min/vs/loader.js');
//const amdRequire = amdLoader.require;

//Information about the file to later use
const fileInfo = document.getElementById('file-info');
const languageMode = document.getElementById('language-mode');

const loadFileBtn = document.getElementById('openFile');
const saveFileBtn = document.getElementById('saveFile');

let editorInstance;

//To be used for having multiple "tabs"
const openFiles = new Map();
let activeFilePath = null;


//Window buttons
document.getElementById('min-btn').onclick = () => window.electronAPI.minimize();
document.getElementById('max-btn').onclick = () => window.electronAPI.maximize();
document.getElementById('close-btn').onclick = () => window.electronAPI.close();

//Converts system file path to a path that monaco is able to use.
/*function uriFromPath(_path) {
    return url.pathToFileURL(path.resolve(_path)).href;
}*/

//looks in the node_modules folder relative to where this script is running.
require.config({
    paths: { 'vs': '../node_modules/monaco-editor/min/vs' }
});

// workaround monaco-css not understanding the environment
self.module = undefined;

//Draws editor within the editor dev
require(['vs/editor/editor.main'], function() {
    monaco.editor.defineTheme('catppuccin-mocha', {
    base: 'vs-dark', // Inherit basic dark mode properties
    inherit: true,
    rules: [
        { token: '', foreground: 'cdd6f4', background: '1e1e2e' },
        { token: 'keyword', foreground: 'cba6f7', fontStyle: 'bold' },
        { token: 'string', foreground: 'a6e3a1' },
        { token: 'identifier', foreground: '89dceb' }, // Sky
        { token: 'type', foreground: 'f9e2af' },       // Yellow
        { token: 'function', foreground: '89b4fa' },   // Blue
        { token: 'comment', foreground: '6c7086', fontStyle: 'italic' },
        { token: 'number', foreground: 'fab387' },     // Peach
        { token: 'operator', foreground: '94e2d5' },   // Teal
    ],
    colors: {
        'editor.background': '#1e1e2e',
        'editor.foreground': '#cdd6f4',
        'editorCursor.foreground': '#f5e0dc', // Rosewater
        'editor.lineHighlightBackground': '#313244', // Surface0
        'editorLineNumber.foreground': '#45475a',
        'editorLineNumber.activeForeground': '#cba6f7',
        'editor.selectionBackground': '#585b70',
        'editor.inactiveSelectionBackground': '#45475a',

        // Extra UI Elements
        'editorWidget.background': '#1e1e2e',
        'editorWidget.border': '#45475a',
        'editorSuggestWidget.background': '#1e1e2e',
        'editorSuggestWidget.border': '#45475a',
        'editorSuggestWidget.selectedBackground': '#313244',
        'editorSuggestWidget.highlightForeground': '#cba6f7',
        'list.hoverBackground': '#313244',
        'list.activeSelectionBackground': '#313244',
        'list.activeSelectionForeground': '#cba6f7',
        'menu.background': '#1e1e2e',
        'menu.foreground': '#cdd6f4',
        'menu.selectionBackground': '#313244',
        'menu.selectionForeground': '#cba6f7',
        'menu.separatorBackground': '#45475a'
    }
});

    editorInstance = monaco.editor.create(document.getElementById('editor'), {
        value: '// Begin typing:', 
        language: 'plaintext',
        fontFamily: '"JetBrains Mono", "Fira Code", monospace',
        fontSize: 16,
        fontLigatures: true,
        fontWeight: "300",
        theme: 'catppuccin-mocha', // catppucin-mocha
        automaticLayout: true, // Handles resizing

        minimap: {
            enabled: true
        },

        // PERFORMANCE FIXES:
        scrollBeyondLastLine: false,   // Reduces math for the scroll container
        renderWhitespace: 'none',      // Showing whitespace in long files is expensive
        fastScrollSensitivity: 7,
        hideCursorInOverviewRuler: true,
        
        // Stops Monaco from trying to "anticipate" every possible layout change
        //tldr: big perf changes
        disableLayerHinting: true,
        
        //Autosuggestion stuff
        wordBasedSuggestions: "currentDocument",
        quickSuggestions: {
            other: true,
            comments: false,
            strings: true,
        },
    });

    editorInstance.onDidChangeModelContent((e) => {
        if (activeFilePath) {
            const fileData = openFiles.get(activeFilePath);
            if (fileData && !fileData.isDirty) {
                fileData.isDirty = true;
                updateTabUI();
            }
        }

        const model = editorInstance.getModel();
        if (!model || model.getValueLength() > 100000) return;

        const lastChange = e.changes[0];
        if (!lastChange || lastChange.text == "" || lastChange.text.length > 10) return;

        const range = new monaco.Range(
            lastChange.range.startLineNumber,
            lastChange.range.startColumn,
            lastChange.range.startLineNumber,
            lastChange.range.startColumn + lastChange.text.length
        );

        const newDecorations = [{
            range: range,
            options: { 
                inlineClassName: 'letter-shake',
                stickiness: monaco.editor.TrackedRangeStickiness.NeverGripDefaultContext
            }
        }];

        const currentDecorations = editorInstance.deltaDecorations([], newDecorations);

        setTimeout(() => {
            if (editorInstance && !editorInstance._isDisposed) {
                editorInstance.deltaDecorations(currentDecorations, []);
            }
        }, 150);
    });

    if (typeof initEffects == 'function') {
        initEffects(editorInstance);
    }


    let characterDecorations = [];

    editorInstance.onDidChangeModelContent((e) => {
        if (activeFilePath) {
            const fileData = openFiles.get(activeFilePath);
            if (fileData && !fileData.isDirty) {
                fileData.isDirty = true;
                updateTabUI();
            }
        }

        const model = editorInstance.getModel();
        if (!model || model.getValueLength() > 50000) return;

        const lastChange = e.changes[0];
        if (!lastChange || lastChange.text == "" || lastChange.text.length > 5) return; // Ignore deletions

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
                    inlineClassName: 'letter-shake',
                    stickiness: monaco.editor.TrackedRangeStickiness.NeverGripDefaultContext
                }
            }
        ];

        //Update decorations
        const addedDecorations = editorInstance.deltaDecorations([], newDecorations);

        //Remove animation class once its done for performance
        setTimeout(() => {
            if (editorInstance && !editorInstance._isDisposed) {
                editorInstance.deltaDecorations(addedDecorations, []);
            }
        }, 100);
    });

    // Start the restore sequence after Monaco is ready
    // (Make sure your monaco loader calls this!)
    restoreSession();

});

// Global Hotkeys
window.addEventListener('keydown', (e) => {
    const isCtrl = e.ctrlKey || e.metaKey;
    const isAlt = e.altKey;

    if (isCtrl) {
        switch (e.key.toLowerCase()) {
            case 's':
                e.preventDefault();
                saveFile();
                break;
            case 'o':
                e.preventDefault();
                loadFile();
                break;
            case 'w':
                e.preventDefault();
                if (activeFilePath) {
                    closeTab(activeFilePath);
                }
                break;
            case 't':
                e.preventDefault();
                toggleTerminal();
                break;
        }

        //Ctrl + Alt
        if(isAlt) {
            switch (e.key.toLowerCase()) {
                case 'arrowleft':
                    e.preventDefault();
                    nextTab('left');
                    break;
                case 'arrowright':
                    e.preventDefault();
                    nextTab('right');
                    break;
            }
        }
    }
}, true);

//Scroll wheel
window.addEventListener('wheel', (e) => {
    // Only trigger if Ctrl is held
    if (e.ctrlKey) {
        // Prevent Monaco from scrolling the text
        e.preventDefault();
        e.stopImmediatePropagation();

        if (e.deltaY < 0) {
            // Scroll Up
            nextTab('left');
        } else if (e.deltaY > 0) {
            // Scroll Down
            nextTab('right');
        }
    }
}, { passive: false, capture: true });


loadFileBtn.onclick = loadFile;
saveFileBtn.onclick = saveFile;


async function loadFile() {
    console.log('Opening file:');
    
    // Invoke the main process to open the dialog
    const fileData = await window.electronAPI.openFileDialog();

    //Only run if the user actually picked a file
    if (fileData && editorInstance) {     
        
        handleFileSelection(fileData.path, fileData.content);

        updateStatusBar(fileData.path);
    }
}

async function saveFile() {
    if (!editorInstance || !activeFilePath) return;
    const textToSave = editorInstance.getValue();

    const success = await window.electronAPI.saveFile(activeFilePath, textToSave);
    
    if (success) {
        // Mark as clean
        const fileData = openFiles.get(activeFilePath);
        if (fileData) {
            fileData.isDirty = false;
            updateTabUI(); // Remove the dot
        }
    }
}

function handleFileSelection(filePath, content) {
    
    saveCurrentState();
    
    //Check if any tabs has this path already
    if(openFiles.has(filePath)) {
        switchTab(filePath);
    } else {
        //Create a new model for the path
        const newModel = monaco.editor.createModel(
            content,
            undefined,
            monaco.Uri.file(filePath)
        );

        //Store the model AND the dirty state in the Map
        openFiles.set(filePath, {
            model: newModel,
            isDirty: false,
            viewState: null //Initialized with no saved state
        });

        //Move to the new model
        editorInstance.setModel(newModel);
        activeFilePath = filePath;
    }
    //Update the UI to create the tab
    updateTabUI();

    //Update the electron-store
    window.electronAPI.saveSession(Array.from(openFiles.keys()));
}

function switchTab(path) {

    saveCurrentState();

    const fileData = openFiles.get(path);
    if(fileData) {
        editorInstance.setModel(fileData.model);
        activeFilePath = path;

        //Restore the view state of the tab we're switching to
        if(fileData.viewState) {
            editorInstance.restoreViewState(fileData.viewState);
        }

        //Focus to the editor so we can type right away without needing to click
        editorInstance.focus();

        updateStatusBar(path);
    }
    updateTabUI();
}

//Helper function for saving the state of monaco
function saveCurrentState() {
    if(activeFilePath && openFiles.has(activeFilePath)) {
        const state = editorInstance.saveViewState();
        openFiles.get(activeFilePath).viewState = state;
    }
}

function updateTabUI() {
    const tabBar = document.getElementById('tab-bar');

    //Clear it so buttons don't duplicate
    tabBar.innerHTML = "";

    //Loop through the map for every open tab
    openFiles.forEach((fileData, filePath) => {
        // Create the main tab container
        const tab = document.createElement('div');
        tab.classList.add('tab');
        if (filePath == activeFilePath) tab.classList.add('active');

        //Add a dot if dirty
        const statusDot = fileData.isDirty ? "● " : "";

        //Create the label (filename only, not entire path)
        const label = document.createElement('span');
        label.textContent =  statusDot + filePath.split(/[\\/]/).pop(); //
        
        // When clicking the label, switch to that tab
        label.onclick = () => {
            switchTab(filePath);
            updateTabUI(); //
        };

        //Create the close Button
        const closeBtn = document.createElement('span');
        closeBtn.textContent = ' ×';
        closeBtn.classList.add('close-btn');

        // When clicking the close-btn, close the tab
        closeBtn.onclick = (e) => {
            e.stopPropagation();
            closeTab(filePath);
        };

        //Append everything to the tab and tabBar
        tab.appendChild(label);
        tab.appendChild(closeBtn);
        tabBar.appendChild(tab);
    });
}

function closeTab(path) {
    //Get the model from the Map
    const fileData = openFiles.get(path);

    if(fileData) {
        //Get rid of the model then delete it from the Map
        fileData.model.dispose();
        openFiles.delete(path);

        //What to show next
        if(activeFilePath == path) {
            //Get all other paths
            const remainingPaths = Array.from(openFiles.keys());

            if(remainingPaths.length > 0) {
                //Switch to last opened file.
                switchTab(remainingPaths[remainingPaths.length - 1]);
            } else {
                //If no other files, clear editor and tracker
                editorInstance.setModel(null);
                activeFilePath = null;
                updateStatusBar(null);
            }
        }

        //Update the UI
        updateTabUI();
        
        // Update the electron-store
        window.electronAPI.saveSession(Array.from(openFiles.keys()));
    }
}

async function loadFileFromPath(path) {
    //Call main process to read the file data
    const fileData = await window.electronAPI.readFilePath(path);

    if(fileData) {
        handleFileSelection(fileData.path, fileData.content);
    } else {
        console.error("Could not restore file:", path);
    }
}

async function restoreSession() {
    // Get the list of saved paths from electron-store
    const savedPaths = await window.electronAPI.getSession();

    if (savedPaths && savedPaths.length > 0) {
        console.log(`Restoring ${savedPaths.length} tabs...`);
        
        // Using a loop instead of Promise.all to ensure sequential UI updates
        for (const path of savedPaths) {
            await loadFileFromPath(path);
        }
        
        //Switch to the last file opened to make it the focus
        updateTabUI();
    }
}

function updateStatusBar(path) {
    
    //No file open
    if(!path) {
        if (fileInfo) fileInfo.textContent = "No file open";
        if(languageMode) languageMode.textContent = "Plain Text";
        return;
    }

    const fileName = path.split(/[\\/]/).pop();
    const ext = fileName.split('.').pop().toLowerCase();

    if(fileInfo) fileInfo.textContent = `Editing: ${fileName}`;

    const langMap = { 
        // Systems & Game Dev
        'cpp': 'cpp', 'hpp': 'cpp', 'h': 'cpp', 'c': 'c', 'cs': 'csharp', 
        'rs': 'rust', 'go': 'go', 'java': 'java', 'kt': 'kotlin',
        
        // Web Development
        'js': 'javascript', 'mjs': 'javascript', 'ts': 'typescript', 
        'jsx': 'javascript', 'tsx': 'typescript',
        'html': 'html', 'css': 'css', 'scss': 'scss', 'less': 'less',
        'php': 'php',
        
        // Scripting & Data
        'py': 'python', 'rb': 'ruby', 'sh': 'shell', 'bash': 'shell',
        'ps1': 'powershell', 'lua': 'lua',
        'sql': 'sql', 'json': 'json', 'yaml': 'yaml', 'yml': 'yaml',
        'xml': 'xml', 'md': 'markdown', 'toml': 'toml',
        
        // Configs & Logic (Relevant for your classes!)
        'tex': 'latex', 'latex': 'latex', 'bib': 'latex',
        'dockerfile': 'dockerfile', 'makefile': 'makefile'
    };

    const detectedLang = langMap[ext] || 'plaintext';

    if (languageMode) {
        const displayNames = { 
            'cpp': 'C++', 'rs': 'Rust', 'js': 'JavaScript', 'ts': 'TypeScript',
            'py': 'Python', 'cs': 'C#', 'sh': 'Shell', 'md': 'Markdown',
            'yml': 'YAML', 'json': 'JSON', 'tex': 'LaTeX'
        };
        languageMode.textContent = displayNames[detectedLang] || detectedLang.toUpperCase();
    }

    //Ensures that Monaco switches syntax highlighting (should be smart enough to do this by itself, more of a safeguard than anything)
    const model = editorInstance.getModel();
    if (model) {
        monaco.editor.setModelLanguage(model, detectedLang);
    }
}

let lastHeight = 400;
function toggleTerminal() {
    const terminal = document.getElementById('terminal-area');
    const resizer = document.getElementById('terminal-resizer');

    const isCollapsing = !terminal.classList.contains('collapsed');

    //Transition animation stuff
    if(isCollapsing) {
        lastHeight = terminal.offsetHeight;
        terminal.classList.add('collapsed');
        if (resizer) resizer.classList.add('collapsed');
    } else {
        //Should go back to the height it was last at
        terminal.style.height = `${lastHeight}px`;
        terminal.classList.remove('collapsed');
        if (resizer) resizer.classList.remove('collapsed');
    }

    //Monaco animation
    const animInterval = setInterval(() => {
        if (editorInstance) editorInstance.layout();
    }, 16); // ~60fps

    setTimeout(() => {
        clearInterval(animInterval);
        if (typeof window.fitTerminal == 'function') window.fitTerminal();

        //Focus switching
        if(isCollapsing) {
            if(editorInstance) editorInstance.focus();
        } else {
            if (window.xtermInstance) window.xtermInstance.focus();
        }
    }, 350);

    //Let monaco know the space has changed
    if(editorInstance) {
        setTimeout(() => {
            editorInstance.layout();
        }, 10);
    }

    //If its not hidden, call the terminal fit function
    if(!terminal.classList.contains('collapsed') && typeof window.fitTerminal == 'function') {
        setTimeout(() => {
            window.fitTerminal();
        }, 50);
    }

}

// TERMINAL RESIZING
const terminalResizer = document.getElementById('terminal-resizer');
const terminalArea = document.getElementById('terminal-area');
let isResizingTerminal = false;
let animationFrameId = null;

if (terminalResizer) {
    terminalResizer.addEventListener('mousedown', (e) => {
        isResizingTerminal = true;
        terminalArea.classList.add('no-transition'); // Kill the animation for the drag
        document.body.style.cursor = 'ns-resize';
        document.body.style.userSelect = 'none';
    });
}

window.addEventListener('mousemove', (e) => {
    if (!isResizingTerminal) return;

    // Calculate height based on mouse position relative to the bottom status bar
    const newHeight = window.innerHeight - e.clientY - 25;

    // Constrain the height so it doesn't break the UI
    if (newHeight > 50 && newHeight < window.innerHeight * 0.8) {
        terminalArea.style.height = `${newHeight}px`;
        lastHeight = newHeight;

        if (!animationFrameId) {
            animationFrameId = window.requestAnimationFrame(() => {
                // Update Monaco layout in real-time
                if (editorInstance) {
                    editorInstance.layout();
                }

                // Trigger the terminal's internal fit if it exists
                if (typeof window.fitTerminal == 'function') {
                    window.fitTerminal();
                }
                animationFrameId = null;
            });
        }
    }
});

window.addEventListener('mouseup', () => {
    if (isResizingTerminal) {
        isResizingTerminal = false;
        terminalArea.classList.remove('no-transition'); // Re-enable for Ctrl+T
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    }
});

//Being able to switch tabs via keyboard shortcuts
function nextTab(dir) {
    const fileKeys = Array.from(openFiles.keys());

    if (fileKeys.length <=1) return; //Can't move if theres only one file

    const current = fileKeys.indexOf(activeFilePath);

    let newIndex;
    //Note: mod is used to ensure that the index wraps around
    if (dir == 'right') {
        newIndex = (current + 1) % fileKeys.length;
    } else {
        newIndex = (current - 1 + fileKeys.length) % fileKeys.length;
    }

    switchTab(fileKeys[newIndex]);
}
