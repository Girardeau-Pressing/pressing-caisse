// electron-main.js
const { app, BrowserWindow, globalShortcut } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

// 👉 Démarrage du backend Node.js
let backend;
function startBackend() {
    backend = spawn('node', [path.join(__dirname, 'server.js')], {
        cwd: __dirname,
        detached: false
    });

    backend.stdout?.on('data', data => console.log(`Backend: ${data}`));
    backend.stderr?.on('data', data => console.error(`Backend Error: ${data}`));
}

// 👉 Créer la fenêtre en mode caisse
function createWindow() {
    const win = new BrowserWindow({
        kiosk: true,          // Mode plein écran verrouillé
        frame: false,         // Sans barre Windows
        autoHideMenuBar: true,
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    win.loadFile(path.join(__dirname, 'frontend', 'login_salarie.html'));
}

app.whenReady().then(() => {
    startBackend();

    // Raccourci pour quitter proprement l'application
    globalShortcut.register('Control+Q', () => app.quit());

    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

// 👉 Stop backend proprement
app.on('before-quit', () => {
    if (backend) {
        backend.kill();
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
