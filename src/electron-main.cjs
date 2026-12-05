const { app, BrowserWindow, Menu, Tray, nativeImage, shell, dialog } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const appIconPath = path.join(__dirname, "..", "build", "icon.png");

let mainWindow = null;
let tray = null;
let serverModule = null;
let hostUrl = "";
let quitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 760,
    minWidth: 780,
    minHeight: 620,
    title: "Trivia Remote",
    icon: appIconPath,
    backgroundColor: "#f6f7f9",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadURL(hostUrl);

  mainWindow.on("close", (event) => {
    if (quitting) return;
    event.preventDefault();
    mainWindow.hide();
  });
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(appIconPath));
  tray.setToolTip("Trivia Remote");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: "Show Trivia Remote",
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
        }
      },
      {
        label: "Open Remote Host Page",
        click: () => shell.openExternal(hostUrl)
      },
      { type: "separator" },
      {
        label: "Close",
        click: () => quitApp()
      }
    ])
  );

  tray.on("double-click", () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

async function startServer() {
  serverModule = await import(pathToFileURL(path.join(__dirname, "server.js")).href);
  await Promise.race([
    serverModule.ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error("The local server did not start within 15 seconds.")), 15000))
  ]);
  hostUrl = `http://localhost:${serverModule.port}/host`;
  serverModule.appEvents.on("quit-requested", () => quitApp());
}

async function quitApp() {
  if (quitting) return;
  quitting = true;

  try {
    await serverModule?.shutdown?.();
  } finally {
    app.quit();
  }
}

app.whenReady().then(async () => {
  try {
    await startServer();
    createTray();
    createWindow();
  } catch (error) {
    console.error(error);
    dialog.showErrorBox("Trivia Remote could not start", error.message || String(error));
    app.quit();
  }
});

app.on("activate", () => {
  if (!mainWindow) createWindow();
  mainWindow.show();
});

app.on("before-quit", (event) => {
  // Cmd+Q, the Dock icon's Quit item, and other OS-level quit triggers call
  // app.quit() directly through Electron's default menu, bypassing quitApp()'s
  // async cleanup (helper process, discovery socket, local HTTP server). Intercept
  // once here so every quit path runs the same cleanup before actually exiting.
  if (quitting) return;
  event.preventDefault();
  quitApp();
});

app.on("window-all-closed", (event) => {
  event.preventDefault();
});
