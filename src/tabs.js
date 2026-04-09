//To be used for having multiple "tabs"
window.openFiles = new Map();
window.activeFilePath = null;

async function loadFile() {
    console.log('Opening file:');
    
    // Invoke the main process to open the dialog
    const fileData = await window.electronAPI.openFileDialog();

    //Only run if the user actually picked a file
    if (fileData && window.editorInstance) {     
        handleFileSelection(fileData.path, fileData.content);
        if (window.updateStatusBar) window.updateStatusBar(fileData.path);
    }
}

async function saveFile() {
    if (!window.editorInstance || !window.activeFilePath) return;
    const textToSave = window.editorInstance.getValue();

    const success = await window.electronAPI.saveFile(window.activeFilePath, textToSave);
    
    if (success) {
        // Mark as clean
        const fileData = window.openFiles.get(window.activeFilePath);
        if (fileData) {
            fileData.isDirty = false;
            updateTabUI(); // Remove the dot
        }
    }
}

function handleFileSelection(filePath, content) {
    saveCurrentState();
    
    //Check if any tabs has this path already
    if(window.openFiles.has(filePath)) {
        switchTab(filePath);
    } else {
        //Create a new model for the path
        const newModel = monaco.editor.createModel(
            content,
            undefined,
            monaco.Uri.file(filePath)
        );

        //Store the model AND the dirty state in the Map
        window.openFiles.set(filePath, {
            model: newModel,
            isDirty: false,
            viewState: null //Initialized with no saved state
        });

        // Notify LSP of new C++ document
        if (window.lspDidOpen) {
            const ext = filePath.split('.').pop().toLowerCase();
            if (['cpp', 'c', 'h', 'hpp', 'cc', 'cxx', 'hxx'].includes(ext)) {
                window.lspDidOpen(filePath, content);
            }
        }

        //Move to the new model
        window.editorInstance.setModel(newModel);
        window.activeFilePath = filePath;
    }
    //Update the UI to create the tab
    updateTabUI();

    //Update the electron-store
    window.electronAPI.saveSession(Array.from(window.openFiles.keys()));
}

function updateTabUI() {
    const tabBar = document.getElementById('tab-bar');

    //Clear it so buttons don't duplicate
    tabBar.innerHTML = "";

    //Map that shows how many times each filename shows up
    const nameCounts = {};
    window.openFiles.forEach((_, filePath) => {
        const fileName = filePath.split(/[\\/]/).pop();
        nameCounts[fileName] = (nameCounts[fileName] || 0) + 1;
    });

    //Loop through the map for every open tab
    window.openFiles.forEach((fileData, filePath) => {
        // Create the main tab container
        const tab = document.createElement('div');
        tab.classList.add('tab');
        if (filePath == window.activeFilePath) tab.classList.add('active');

        // Add the icon to the tab
        const pathParts = filePath.split(/[\\/]/);
        const fileName = pathParts.pop();
        const ext = fileName.split('.').pop().toLowerCase();
        
        const icon = document.createElement('span');
        icon.classList.add('item-icon');
        tab.classList.add(`file-${ext}`);

        //Add a dot if dirty
        const statusDot = fileData.isDirty ? "● " : "";

        //Create the label (filename only, not entire path)
        let displayTitle = fileName;
        if (nameCounts[fileName] > 1 && pathParts.length > 0) {
            const parentFolder = pathParts.pop();
            displayTitle = `${parentFolder}/${fileName}`;
        }

        const label = document.createElement('span');
        label.textContent =  statusDot + displayTitle;
        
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
        tab.appendChild(icon);
        tab.appendChild(label);
        tab.appendChild(closeBtn);
        tabBar.appendChild(tab);
    });
}

function switchTab(path) {

    saveCurrentState();

    const fileData = window.openFiles.get(path);
    if(fileData && window.editorInstance) {
        window.editorInstance.setModel(fileData.model);
        window.activeFilePath = path;

        //Restore the view state of the tab we're switching to
        if(fileData.viewState) {
            window.editorInstance.restoreViewState(fileData.viewState);
        }

        //Focus to the editor so we can type right away without needing to click
        window.editorInstance.focus();

        if(window.updateStatusBar) window.updateStatusBar(path);
    }
    updateTabUI();
}

//Helper function for saving the state of monaco
function saveCurrentState() {
    if(window.activeFilePath && window.openFiles.has(window.activeFilePath) && window.editorInstance) {
        const state = window.editorInstance.saveViewState();
        window.openFiles.get(window.activeFilePath).viewState = state;
    }
}

function closeTab(path) {
    //Get the model from the Map
    const fileData = window.openFiles.get(path);

    if(fileData) {
        // Notify LSP the document is closing
        if (window.lspDidClose) window.lspDidClose(path);

        //Get rid of the model then delete it from the Map
        fileData.model.dispose();
        window.openFiles.delete(path);

        //What to show next
        if(window.activeFilePath == path) {
            //Get all other paths
            const remainingPaths = Array.from(window.openFiles.keys());

            if(remainingPaths.length > 0) {
                //Switch to last opened file.
                switchTab(remainingPaths[remainingPaths.length - 1]);
            } else {
                //If no other files, clear editor and tracker
                window.editorInstance.setModel(null);
                window.activeFilePath = null;
                if (window.updateStatusBar) window.updateStatusBar(null);
            }
        }

        //Update the UI
        updateTabUI();
        
        // Update the electron-store
        window.electronAPI.saveSession(Array.from(window.openFiles.keys()));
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

//Being able to switch tabs via keyboard shortcuts
function nextTab(dir) {
    const fileKeys = Array.from(window.openFiles.keys());

    if (fileKeys.length <=1) return; //Can't move if theres only one file

    const current = fileKeys.indexOf(window.activeFilePath);

    let newIndex;
    //Note: mod is used to ensure that the index wraps around
    if (dir == 'right') {
        newIndex = (current + 1) % fileKeys.length;
    } else {
        newIndex = (current - 1 + fileKeys.length) % fileKeys.length;
    }

    switchTab(fileKeys[newIndex]);
}

window.updateTabUI = updateTabUI;
window.switchTab = switchTab;
window.saveCurrentState = saveCurrentState;
window.closeTab = closeTab;
window.nextTab = nextTab;
window.loadFile = loadFile;
window.saveFile = saveFile;
window.handleFileSelection = handleFileSelection;
window.restoreSession = restoreSession;