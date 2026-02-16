//To be used for having multiple "tabs"
window.openFiles = new Map();
window.activeFilePath = null;

function updateTabUI() {
    const tabBar = document.getElementById('tab-bar');

    //Clear it so buttons don't duplicate
    tabBar.innerHTML = "";

    //Loop through the map for every open tab
    window.openFiles.forEach((fileData, filePath) => {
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

        if(window.updateStatusBar) updateStatusBar(path);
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