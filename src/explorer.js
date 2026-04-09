const explorerContainer = document.getElementById('explorer-area');

// Persistent header with refresh button (survives innerHTML clears on explorerTree)
const explorerHeader = document.createElement('div');
explorerHeader.id = 'explorer-header';
const refreshBtn = document.createElement('button');
refreshBtn.id = 'refresh-explorer-btn';
refreshBtn.title = 'Refresh';
refreshBtn.textContent = '↻';
refreshBtn.onclick = () => refreshExplorer();
explorerHeader.appendChild(refreshBtn);
explorerContainer.appendChild(explorerHeader);

// Scrollable tree area
const explorerTree = document.createElement('div');
explorerTree.id = 'explorer-tree';
explorerContainer.appendChild(explorerTree);

let expandedPaths = new Set();
let currentRoot = null;

function saveExplorerState() {
    window.electronAPI.saveExplorerState({
        root: currentRoot,
        expanded: Array.from(expandedPaths)
    });
}

async function openFolder() {
    const folderPath = await window.electronAPI.selectFolder();
    if(folderPath) {
        currentRoot = folderPath;
        expandedPaths.clear();

        //Root should be expanded by default
        expandedPaths.add(currentRoot);
        saveExplorerState();
        
        // Clear previous tree before rendering the new one
        explorerTree.innerHTML = '';
        explorerContainer.classList.remove('collapsed');

        //Create the root folder manually for it to show up on the explorer
        const rootName = folderPath.split(/[\\/]/).pop() || folderPath;
        const rootLi = document.createElement('li');
        rootLi.classList.add('tree-item', 'directory', 'expanded');

        const label = document.createElement('div');
        label.classList.add('item-label');

        const icon = document.createElement('span');
        icon.classList.add('item-icon');

        label.appendChild(icon);
        label.appendChild(document.createTextNode(rootName));
        rootLi.appendChild(label);

        //Put in UL and attach
        const rootUl = document.createElement('ul');
        rootUl.classList.add('tree-list');
        rootUl.appendChild(rootLi);
        explorerTree.appendChild(rootUl);

        //Root folder toggle logic
        label.onclick = (e) => {
            e.stopPropagation();
            rootLi.classList.toggle('expanded');
            if(rootLi.classList.contains('expanded')) {
                expandedPaths.add(currentRoot);
            } else {
                expandedPaths.delete(currentRoot);
            }
            saveExplorerState();
        }

        //Render the rest of the tree
        await renderTree(folderPath, rootLi);

        // Start C++ IntelliSense for the new workspace
        if (window.lspInit) window.lspInit(currentRoot);
    }
}

async function restoreExplorer() {
    const state = await window.electronAPI.getExplorerState();
    if (state && state.root) {
        try {
            await window.electronAPI.getDirectoryTree(state.root);
            currentRoot = state.root;
            expandedPaths = new Set(state.expanded || []);
            
            explorerTree.innerHTML = '';
            explorerContainer.classList.remove('collapsed');

            const rootName = currentRoot.split(/[\\/]/).pop() || currentRoot;
            const rootLi = document.createElement('li');
            rootLi.classList.add('tree-item', 'directory');
            if (expandedPaths.has(currentRoot)) rootLi.classList.add('expanded');

            const label = document.createElement('div');
            label.classList.add('item-label');
            const icon = document.createElement('span');
            icon.classList.add('item-icon');

            label.appendChild(icon);
            label.appendChild(document.createTextNode(rootName));
            rootLi.appendChild(label);

            const rootUl = document.createElement('ul');
            rootUl.classList.add('tree-list');
            rootUl.appendChild(rootLi);
            explorerTree.appendChild(rootUl);

            label.onclick = (e) => {
                e.stopPropagation();
                rootLi.classList.toggle('expanded');
                if (rootLi.classList.contains('expanded')) {
                    expandedPaths.add(currentRoot);
                } else {
                    expandedPaths.delete(currentRoot);
                }
                saveExplorerState();

                if (rootLi.classList.contains('expanded') && rootLi.querySelectorAll('ul').length == 0) {
                    renderTree(currentRoot, rootLi);
                }
            };

            if (rootLi.classList.contains('expanded')) {
                await renderTree(currentRoot, rootLi);
            }

            // Start C++ IntelliSense for the restored workspace
            if (window.lspInit) window.lspInit(currentRoot);
        } catch (e) {
            console.error("Failed to restore explorer root:", state.root, e);
        }
    }
}

async function renderTree(path, container) {
    const data = await window.electronAPI.getDirectoryTree(path);
    const ul = document.createElement('ul');
    ul.classList.add('tree-list');

    //Sorts folders first then filees
    const sortedChildren = data.children.sort((a, b) => {
        if (a.type == b.type) return a.name.localeCompare(b.name);
        return a.type == 'directory' ? -1 : 1;
    });

    sortedChildren.forEach(item => {
        const li = document.createElement('li');
        li.classList.add('tree-item', item.type);

        const label = document.createElement('div');
        label.classList.add('item-label');

        const icon = document.createElement('span');
        icon.classList.add('item-icon');
        
        const nameText = document.createTextNode(item.name);

        if (item.type == 'directory') {
            // Restore expanded state
            if (expandedPaths.has(item.path)) {
                li.classList.add('expanded');
                renderTree(item.path, li);
            }

            label.onclick = async (e) => {
                e.stopPropagation();
                li.classList.toggle('expanded');

                if (li.classList.contains('expanded')) {
                    expandedPaths.add(item.path);
                } else {
                    expandedPaths.delete(item.path);
                }
                saveExplorerState();

                // Lazy loading
                if (li.classList.contains('expanded') && li.querySelectorAll('ul').length == 0) {
                    renderTree(item.path, li);
                }
            };
        } else {
            const ext = item.name.split('.').pop().toLowerCase();
            li.classList.add(`file-${ext}`);

            label.onclick = async () => {
                const fileData = await window.electronAPI.readFilePath(item.path);
                if(window.handleFileSelection) {
                    window.handleFileSelection(fileData.path, fileData.content);
                }
            };
        }

        label.appendChild(icon);
        label.appendChild(nameText);
        li.appendChild(label);
        ul.appendChild(li);
    });
    
    container.appendChild(ul);
}

async function refreshExplorer() {
    if (!currentRoot) return;

    explorerTree.innerHTML = '';

    const rootName = currentRoot.split(/[\\/]/).pop() || currentRoot;
    const rootLi = document.createElement('li');
    rootLi.classList.add('tree-item', 'directory');
    if (expandedPaths.has(currentRoot)) rootLi.classList.add('expanded');

    const label = document.createElement('div');
    label.classList.add('item-label');
    const icon = document.createElement('span');
    icon.classList.add('item-icon');

    label.appendChild(icon);
    label.appendChild(document.createTextNode(rootName));
    rootLi.appendChild(label);

    const rootUl = document.createElement('ul');
    rootUl.classList.add('tree-list');
    rootUl.appendChild(rootLi);
    explorerTree.appendChild(rootUl);

    label.onclick = (e) => {
        e.stopPropagation();
        rootLi.classList.toggle('expanded');
        if (rootLi.classList.contains('expanded')) {
            expandedPaths.add(currentRoot);
        } else {
            expandedPaths.delete(currentRoot);
        }
        saveExplorerState();
        if (rootLi.classList.contains('expanded') && rootLi.querySelectorAll('ul').length === 0) {
            renderTree(currentRoot, rootLi);
        }
    };

    if (rootLi.classList.contains('expanded')) {
        await renderTree(currentRoot, rootLi);
    }

    // Reload all open tab contents from disk
    if (window.openFiles) {
        for (const [filePath, fileData] of window.openFiles) {
            const result = await window.electronAPI.readFilePath(filePath);
            if (result && fileData.model) {
                fileData.model.setValue(result.content);
                fileData.isDirty = false;
            }
        }
        if (window.updateTabUI) window.updateTabUI();
    }
}

window.openFolder = openFolder;
window.restoreExplorer = restoreExplorer;
window.refreshExplorer = refreshExplorer;