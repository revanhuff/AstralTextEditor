import { Terminal } from '../node_modules/@xterm/xterm/lib/xterm.mjs';

// Wait for the DOM to be ready
window.addEventListener('DOMContentLoaded', () => {
  if (typeof Terminal == 'undefined') {
    console.error('xterm.js (Terminal) is not loaded. Check script paths in index.html');
    document.body.innerHTML = '<h1 style="color: white">Error: xterm.js not loaded</h1>';
    return;
  }

  if (!window.pty) {
    console.error('window.pty is not defined. Check preload.js');
    document.body.innerHTML = '<h1 style="color: white">Error: pty bridge not loaded</h1>';
    return;
  }

  // Initialize xterm.js
  const xterm = new Terminal({
    cursorBlink: true,
    fontFamily: '"JetBrains Mono", "Fira Code", monospace',
    theme: {
      background: '#000'
    }
  });
  
  const container = document.getElementById('xterm');
  if (container) {
    xterm.open(container);
    
    // Setup communication between xterm.js and node-pty via IPC
    xterm.onData(data => window.pty.write(data));
    window.pty.onData(data => xterm.write(data));

    // Initiate pty spawn as renderer is ready
    window.pty.spawn();
    
    console.log('Terminal initialized and pty spawned');
  } else {
    console.error('Container #xterm not found');
  }
});