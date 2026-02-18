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
        if (window.editorInstance) window.editorInstance.layout();
    }, 16);

    setTimeout(() => {
        clearInterval(animInterval);
        if (typeof window.fitTerminal == 'function') window.fitTerminal();

        //Focus switching
        if(isCollapsing) {
            if(window.editorInstance) window.editorInstance.focus();
        } else {
            if (window.xtermInstance) window.xtermInstance.focus();
        }
    }, 350);

    //Let monaco know the space has changed
    if(window.editorInstance) {
        setTimeout(() => {
            window.editorInstance.layout();
        }, 10);
    }

    //If its not hidden, call the terminal fit function
    if(!terminal.classList.contains('collapsed') && typeof window.fitTerminal == 'function') {
        setTimeout(() => {
            window.fitTerminal();
        }, 50);
    }

}

// TERMINAL AND EXPLORER RESIZING
const terminalResizer = document.getElementById('terminal-resizer');
const terminalArea = document.getElementById('terminal-area');
const explorerResizer = document.getElementById('explorer-resizer');
const explorerArea = document.getElementById('explorer-area');
let isResizingTerminal = false;
let terminalAnimationFrameId = null;
let isResizingExplorer = false;
let explorerAnimationFrameId = null;

if (terminalResizer) {
    terminalResizer.addEventListener('mousedown', (e) => {
        isResizingTerminal = true;
        terminalArea.classList.add('no-transition'); // Kill the animation for the drag
        document.body.style.cursor = 'ns-resize';
        document.body.style.userSelect = 'none';
    });
}

if(explorerResizer) {
    explorerResizer.addEventListener('mousedown', (e) => {
        isResizingExplorer = true;
        explorerArea.classList.add('no-transition');
        document.body.style.cursor = 'ew-resize';
        document.body.style.userSelect = 'none';
    });
}

window.addEventListener('mousemove', (e) => {
    if ((!isResizingTerminal) && (!isResizingExplorer)) return;

    if(isResizingTerminal) {
        // Calculate height based on mouse position relative to the bottom status bar
        const newHeight = window.innerHeight - e.clientY - 25;

        // Constrain the height so it doesn't break the UI
        if (newHeight > 50 && newHeight < window.innerHeight * 0.8) {
            terminalArea.style.height = `${newHeight}px`;
            lastHeight = newHeight;

            if (!terminalAnimationFrameId) {
                terminalAnimationFrameId = window.requestAnimationFrame(() => {
                    // Update Monaco layout in real-time
                    if (window.editorInstance) {
                        window.editorInstance.layout();
                    }

                    // Trigger the terminal's internal fit if it exists
                    if (typeof window.fitTerminal == 'function') {
                        window.fitTerminal();
                    }
                    terminalAnimationFrameId = null;
                });
            }
        }
    }

    if(isResizingExplorer) {
        // Calculate height based on mouse position relative to the bottom status bar
        const newWidth = e.clientX;

        // Constrain the height so it doesn't break the UI
        if (newWidth > 100 && newWidth < window.innerWidth * 0.4) {
            explorerArea.style.width = `${newWidth}px`;
            lastExplorerWidth = newWidth

            if (!explorerAnimationFrameId) {
                explorerAnimationFrameId = window.requestAnimationFrame(() => {
                    // Update Monaco layout in real-time
                    if (window.editorInstance) {
                        window.editorInstance.layout();
                    }

                    explorerAnimationFrameId = null;
                });
            }
        }
    }
    
});

window.addEventListener('mouseup', () => {
    if (isResizingTerminal) {
        isResizingTerminal = false;
        terminalArea.classList.remove('no-transition'); // Re-enable for Ctrl+T
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    } else if (isResizingExplorer) {
        isResizingExplorer = false;
        explorerArea.classList.remove('no-transition');
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    }
});


let lastExplorerWidth = window.innerWidth * 0.2;
function toggleExplorer() {
    const explorer = document.getElementById('explorer-area');
    const resizer = document.getElementById('explorer-resizer');
    const isCollapsing = !explorer.classList.contains('collapsed');

    if (isCollapsing) {
        lastExplorerWidth = explorer.offsetWidth;
        explorer.classList.add('collapsed');
        if (resizer) resizer.classList.add('collapsed');
    } else {
        explorer.style.width = `${lastExplorerWidth}px`;
        explorer.classList.remove('collapsed');
        if (resizer) resizer.classList.remove('collapsed');
    }

    // Monaco layout adjustment
    const animInterval = setInterval(() => {
        if (window.editorInstance) window.editorInstance.layout();
    }, 16);

    setTimeout(() => {
        clearInterval(animInterval);
        if (window.editorInstance) window.editorInstance.layout();
    }, 350);
}

window.toggleTerminal = toggleTerminal;
window.toggleExplorer = toggleExplorer;
