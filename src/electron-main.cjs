const { app, BrowserWindow, Menu, Tray, nativeImage, shell, dialog } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const updateFeedUrl = "https://api.github.com/repos/SadBronto/trivia-remote/releases/latest";
const releasePageUrl = "https://github.com/SadBronto/trivia-remote/releases/latest";

const appIconPath = path.join(__dirname, "..", "build", "icon.png");

let mainWindow = null;
let tray = null;
let serverModule = null;
let hostUrl = "";
let quitting = false;
let updateCheckInProgress = false;

function versionParts(value) {
  const match = String(value || "").match(/(\d+)\.(\d+)\.(\d+)/);
  return match ? match.slice(1).map(Number) : [0, 0, 0];
}

function isNewerVersion(candidate, current) {
  const next = versionParts(candidate);
  const installed = versionParts(current);
  for (let index = 0; index < next.length; index += 1) {
    if (next[index] > installed[index]) return true;
    if (next[index] < installed[index]) return false;
  }
  return false;
}

async function checkForUpdates({ quiet = false } = {}) {
  if (updateCheckInProgress || !app.isPackaged) return;
  updateCheckInProgress = true;

  try {
    const response = await fetch(updateFeedUrl, {
      headers: { accept: "application/vnd.github+json", "user-agent": "Trivia-Remote" }
    });
    if (!response.ok) throw new Error(`Update check returned ${response.status}`);
    const release = await response.json();
    const latest = String(release.tag_name || "").replace(/^v/, "");

    if (!isNewerVersion(latest, app.getVersion())) {
      if (!quiet) await dialog.showMessageBox({ type: "info", title: "Trivia Remote", message: "Trivia Remote is up to date." });
      return;
    }

    const result = await dialog.showMessageBox({
      type: "info",
      title: "Trivia Remote update available",
      message: `Trivia Remote ${latest} is available.`,
      detail: "Open the download page to install the update. Your current version will remain available until you install the new one.",
      buttons: ["Download Update", "Later"],
      defaultId: 0,
      cancelId: 1
    });
    if (result.response === 0) shell.openExternal(release.html_url || releasePageUrl);
  } catch (error) {
    if (!quiet) {
      await dialog.showMessageBox({
        type: "warning",
        title: "Update check failed",
        message: "Trivia Remote could not check for updates.",
        detail: error.message || String(error)
      });
    }
  } finally {
    updateCheckInProgress = false;
  }
}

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
      {
        label: "Check for Updates",
        click: () => checkForUpdates()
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
    setTimeout(() => checkForUpdates({ quiet: true }), 8000);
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
