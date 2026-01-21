import { BrowserWindow, app } from "electron";
import path from "path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
var require = createRequire(import.meta.url), __dirname = path.dirname(fileURLToPath(import.meta.url));
require("electron-squirrel-startup") && app.quit(), app.commandLine.appendSwitch("enable-features", "SharedArrayBuffer"), app.commandLine.appendSwitch("enable-gpu-rasterization"), app.commandLine.appendSwitch("enable-zero-copy"), app.commandLine.appendSwitch("ignore-gpu-blocklist"), app.commandLine.appendSwitch("disable-software-rasterizer"), app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required"), app.commandLine.appendSwitch("js-flags", "--max-old-space-size=512");
var mainWindow = null, createWindow = () => {
	mainWindow = new BrowserWindow({
		width: 1200,
		height: 800,
		minWidth: 800,
		minHeight: 600,
		webPreferences: {
			preload: path.join(__dirname, "preload.js"),
			nodeIntegration: !0,
			contextIsolation: !1,
			backgroundThrottling: !1,
			offscreen: !1,
			spellcheck: !1,
			webgl: !0,
			v8CacheOptions: "bypassHeatCheck"
		},
		backgroundColor: "#000000",
		titleBarStyle: "hidden",
		titleBarOverlay: {
			color: "#1a1a1a",
			symbolColor: "#ffffff",
			height: 30
		},
		show: !1
	}), mainWindow.once("ready-to-show", () => {
		mainWindow?.show();
	}), mainWindow.webContents.session.setPermissionRequestHandler((e, s, c) => {
		["media", "audioCapture"].includes(s) ? c(!0) : c(!1);
	}), mainWindow.webContents.session.setPermissionCheckHandler((e, s) => ["media", "audioCapture"].includes(s)), process.env.VITE_DEV_SERVER_URL ? mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL) : mainWindow.loadFile(path.join(__dirname, "../dist/index.html")), mainWindow.webContents.setFrameRate(60), mainWindow.on("closed", () => {
		mainWindow = null;
	}), mainWindow.on("focus", () => {
		mainWindow?.webContents.send("window-focus");
	});
};
app.whenReady().then(() => {
	createWindow(), app.on("activate", () => {
		BrowserWindow.getAllWindows().length === 0 && createWindow();
	});
}), app.on("window-all-closed", () => {
	process.platform !== "darwin" && app.quit();
}), app.on("browser-window-blur", () => {}), app.requestSingleInstanceLock() ? app.on("second-instance", () => {
	mainWindow && (mainWindow.isMinimized() && mainWindow.restore(), mainWindow.focus());
}) : app.quit();
