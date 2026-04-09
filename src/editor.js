//This uses monaco editor

//const { ipcRenderer, remote } = require('electron');
//const path = require('path');
//const url = require('url');

//Import the loader directly
//const amdLoader = require('../node_modules/monaco-editor/min/vs/loader.js');
//const amdRequire = amdLoader.require;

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
        'editorGhostText.foreground': '#585b70',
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

    let editorInstance = monaco.editor.create(document.getElementById('editor'), {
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
            strings: true,   // Needed for #include "..." path completions
        },
        quickSuggestionsDelay: 100,          // ms before popup appears while typing
        suggestOnTriggerCharacters: true,    // Fire providers on . -> :: " < /
        suggest: {
            snippetsPreventQuickSuggestions: false, // Don't suppress completions near snippets
        },
        inlineSuggest: {
            enabled: true,                   // Ghost text (greyed-out inline preview)
        },
    });

    window.editorInstance = editorInstance;

    editorInstance.onDidChangeModelContent((e) => {
        if (window.activeFilePath) {
            const fileData = window.openFiles.get(window.activeFilePath);
            if (fileData && !fileData.isDirty) {
                fileData.isDirty = true;
                if (window.updateTabUI) window.updateTabUI();
            }
            // Notify LSP of content changes for C++ files
            if (window.lspDidChange) {
                const ext = window.activeFilePath.split('.').pop().toLowerCase();
                if (['cpp', 'c', 'h', 'hpp', 'cc', 'cxx', 'hxx'].includes(ext)) {
                    window.lspDidChange(window.activeFilePath, editorInstance.getValue());
                }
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

        // Defer out of the model-change event to avoid recursive deltaDecorations error
        setTimeout(() => {
            if (!editorInstance || editorInstance._isDisposed) return;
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
        }, 0);
    });

    if (typeof initEffects == 'function') {
        initEffects(editorInstance);
    }


    let characterDecorations = [];

    editorInstance.onDidChangeModelContent((e) => {
        if (window.activeFilePath) {
            const fileData = window.openFiles.get(window.activeFilePath);
            if (fileData && !fileData.isDirty) {
                fileData.isDirty = true;
                if (window.updateTabUI) window.updateTabUI();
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

    // Load lsp.js after Monaco is ready, then start the restore sequence
    const lspScript = document.createElement('script');
    lspScript.src = 'lsp.js';
    lspScript.onload = () => {
        if (window.restoreSession) window.restoreSession();
        if (window.restoreExplorer) window.restoreExplorer();
    };
    document.body.appendChild(lspScript);

});

// Global Hotkeys
window.addEventListener('keydown', (e) => {
    const isCtrl = e.ctrlKey || e.metaKey;
    const isAlt = e.altKey;

    if (isCtrl) {
        switch (e.key.toLowerCase()) {
            case 's':
                e.preventDefault();
                if (window.saveFile) window.saveFile();
                break;
            case 'o':
                e.preventDefault();
                if (window.loadFile) window.loadFile();
                break;
            case 'w':
                e.preventDefault();
                if (window.activeFilePath && window.closeTab) {
                    window.closeTab(window.activeFilePath);
                }
                break;
            case 't':
                e.preventDefault();
                if (window.toggleTerminal) window.toggleTerminal();
                break;
            case 'e':
                e.preventDefault();
                if(window.toggleExplorer) window.toggleExplorer();
        }

        //Ctrl + Alt
        if(isAlt) {
            switch (e.key.toLowerCase()) {
                case 'arrowleft':
                    e.preventDefault();
                    if (window.nextTab) window.nextTab('left');
                    break;
                case 'arrowright':
                    e.preventDefault();
                    if (window.nextTab) window.nextTab('right');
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
            if (window.nextTab) window.nextTab('left');
        } else if (e.deltaY > 0) {
            // Scroll Down
            if (window.nextTab) window.nextTab('right');
        }
    }
}, { passive: false, capture: true });
