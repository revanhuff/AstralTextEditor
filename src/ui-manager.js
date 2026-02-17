//Window buttons
document.getElementById('min-btn').onclick = () => window.electronAPI.minimize();
document.getElementById('max-btn').onclick = () => window.electronAPI.maximize();
document.getElementById('close-btn').onclick = () => window.electronAPI.close();

// File buttons
document.getElementById('openFolder').onclick = () => {
    if (window.openFolder) window.openFolder();
};
document.getElementById('openFile').onclick = () => {
    if (window.loadFile) window.loadFile();
};
document.getElementById('saveFile').onclick = () => {
    if (window.saveFile) window.saveFile();
};

//Status bar updates
function updateStatusBar(path) {

    //Information about the file to later use
    const fileInfo = document.getElementById('file-info');
    const languageMode = document.getElementById('language-mode');
    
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
    const model = window.editorInstance.getModel();
    if (model) {
        monaco.editor.setModelLanguage(model, detectedLang);
    }
}

//Ensures editor.js can call
window.updateStatusBar = updateStatusBar;