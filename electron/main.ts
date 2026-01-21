import { app, BrowserWindow } from 'electron';
import path from 'path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (require('electron-squirrel-startup')) {
    app.quit();
}

// Performance optimizations - enable before app is ready
app.commandLine.appendSwitch('enable-features', 'SharedArrayBuffer');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist'); // Use GPU even if blocklisted
app.commandLine.appendSwitch('disable-software-rasterizer');

// Audio optimizations
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Reduce memory pressure
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512');

let mainWindow: BrowserWindow | null = null;

const createWindow = () => {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: true,
            contextIsolation: false,
            // Performance optimizations
            backgroundThrottling: false, // Keep running at full speed when not focused
            offscreen: false,
            spellcheck: false, // Disable spellcheck for performance
            webgl: true,
            v8CacheOptions: 'bypassHeatCheck', // Faster V8 code caching
        },
        backgroundColor: '#000000',
        titleBarStyle: 'hidden',
        titleBarOverlay: {
            color: '#1a1a1a',
            symbolColor: '#ffffff',
            height: 30
        },
        show: false, // Don't show until ready
    });

    // Show window when ready to prevent visual flash
    mainWindow.once('ready-to-show', () => {
        mainWindow?.show();
    });

    // Automatically grant permissions
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const permissionHandler = (webContents: any, permission: string, callback: (granted: boolean) => void) => {
        const allowedPermissions = ['media', 'audioCapture'];
        if (allowedPermissions.includes(permission)) {
            callback(true);
        } else {
            callback(false);
        }
    };

    mainWindow.webContents.session.setPermissionRequestHandler(permissionHandler);
    mainWindow.webContents.session.setPermissionCheckHandler((webContents, permission) => {
        const allowedPermissions = ['media', 'audioCapture'];
        return allowedPermissions.includes(permission);
    });

    // Load the app
    if (process.env.VITE_DEV_SERVER_URL) {
        mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
        // Only open DevTools in development if needed
        // mainWindow.webContents.openDevTools();
    } else {
        mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }

    // Optimize rendering
    mainWindow.webContents.setFrameRate(60);

    // Clean up on close
    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    // Handle window focus for audio context resume
    mainWindow.on('focus', () => {
        mainWindow?.webContents.send('window-focus');
    });
};

// Optimize app startup
app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// Memory management - clear caches periodically
app.on('browser-window-blur', () => {
    // Optional: reduce memory when window loses focus
    // Uncomment if memory usage is a concern
    // if (mainWindow) {
    //     mainWindow.webContents.session.clearCache();
    // }
});

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });
}
