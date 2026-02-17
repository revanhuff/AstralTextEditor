const explorerContainer = document.getElementById('explorer-area');

async function openFolder() {
    const folderPath = await window.electronAPI.selectFolder();
    if(folderPath) {
        
        // Clear previous tree before rendering the new one
        explorerContainer.innerHTML = ''; 
        explorerContainer.classList.remove('collapsed');

        await renderTree(folderPath, explorerContainer);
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
            label.onclick = async (e) => {
                e.stopPropagation();
                li.classList.toggle('expanded');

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

window.openFolder = openFolder;