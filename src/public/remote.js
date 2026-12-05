const params = new URLSearchParams(window.location.search);
const session = params.get("session") || "";
const pinPanel = document.querySelector("#pinPanel");
const pinInput = document.querySelector("#pinInput");
const remoteControl = document.querySelector("#remoteControl");
const toast = document.querySelector("#toast");
const remoteStatus = document.querySelector("#remoteStatus");
const profileViews = {
  basic: document.querySelector("#basicProfile"),
  keyboard: document.querySelector("#keyboardProfile"),
  custom: document.querySelector("#customProfile")
};
const customRemoteGrid = document.querySelector("#customRemoteGrid");

function getSavedPin() {
  try {
    return window.localStorage.getItem(`trivia-remote-pin:${session}`) || "";
  } catch {
    return "";
  }
}

function savePin(value) {
  try {
    window.localStorage.setItem(`trivia-remote-pin:${session}`, value);
  } catch {
    // Pairing should still work if browser storage is blocked.
  }
}

let pin = params.get("pin") || getSavedPin();
let toastTimer = null;
let helperOnline = false;
let statusTimer = null;
let commandLocked = false;
let currentProfile = "basic";
let lastCommandTap = { command: "", at: 0 };
const activeModifiers = new Set();
let currentCustomLayoutKey = "";
let hostPlatform = "";

if (pin) {
  pinInput.value = pin;
  pair();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 900);
}

function setRemoteStatus(message, online = false) {
  remoteStatus.textContent = message;
  remoteStatus.classList.toggle("online", online);
}

function renderProfile(profile = "basic") {
  currentProfile = profileViews[profile] ? profile : "basic";
  for (const [name, element] of Object.entries(profileViews)) {
    element.hidden = name !== currentProfile;
  }
  remoteControl.dataset.profile = currentProfile;
}

function fallbackCustomLayout() {
  return {
    rows: 4,
    cols: 3,
    buttons: [
      { label: "Next Slide", command: "slideNext" },
      { label: "Previous Slide", command: "slidePrevious" },
      { label: "Mute", command: "mute" },
      { label: "Undo", command: "key:ctrl+z" }
    ]
  };
}

function renderCustomLayout(layout) {
  const customLayout = layout?.buttons?.length ? layout : fallbackCustomLayout();
  const rows = Math.max(1, Math.min(8, Number(customLayout.rows || 4)));
  const cols = Math.max(1, Math.min(3, Number(customLayout.cols || 3)));
  const buttons = customLayout.buttons.slice(0, rows * cols);
  const layoutKey = JSON.stringify({ rows, cols, buttons });
  if (layoutKey === currentCustomLayoutKey) return;

  currentCustomLayoutKey = layoutKey;
  customRemoteGrid.innerHTML = "";
  customRemoteGrid.style.setProperty("--custom-remote-rows", String(rows));
  customRemoteGrid.style.setProperty("--custom-remote-cols", String(cols));

  for (const button of buttons) {
    const element = document.createElement("button");
    element.type = "button";
    if (button.command) {
      element.dataset.command = button.command;
    } else {
      element.disabled = true;
      element.classList.add("is-empty");
    }
    element.textContent = button.label || "";
    customRemoteGrid.append(element);
  }
}

function updateModifierButtons() {
  remoteControl.querySelectorAll("[data-modifier]").forEach((button) => {
    button.classList.toggle("is-active", activeModifiers.has(button.dataset.modifier));
  });
}

function toggleModifier(modifier) {
  if (activeModifiers.has(modifier)) {
    activeModifiers.delete(modifier);
  } else {
    activeModifiers.add(modifier);
  }
  updateModifierButtons();
}

function clearModifiers() {
  activeModifiers.clear();
  updateModifierButtons();
}

// Windows-convention Ctrl shortcuts translated to their real Mac equivalents.
// Most are a simple Ctrl->Cmd swap, but Redo is not: macOS does not use Cmd+Y for
// redo at all, it uses Cmd+Shift+Z, a different key combo entirely.
const macShortcutTranslations = {
  "ctrl+c": "command+c",
  "ctrl+v": "command+v",
  "ctrl+x": "command+x",
  "ctrl+z": "command+z",
  "ctrl+y": "command+shift+z",
  "ctrl+a": "command+a"
};

function buildKeyboardCommand(command) {
  if (!command.startsWith("key:")) return command;
  let body = command.slice(4).toLowerCase();

  if (activeModifiers.size > 0) {
    const parts = body.split("+").filter(Boolean);
    const baseKey = parts.at(-1);
    const modifiers = ["command", "ctrl", "alt", "shift"].filter((modifier) => activeModifiers.has(modifier) || parts.includes(modifier));
    body = [...modifiers, baseKey].join("+");
  }

  if (hostPlatform === "darwin" && macShortcutTranslations[body]) {
    body = macShortcutTranslations[body];
  }

  return `key:${body}`;
}

async function pair() {
  pin = pinInput.value.trim();
  if (!session) {
    showToast("Missing session");
    return;
  }
  if (!pin) {
    showToast("Enter PIN");
    return;
  }

  try {
    const response = await fetch(`/api/sessions/${encodeURIComponent(session)}/remote-seen?pin=${encodeURIComponent(pin)}`, {
      method: "POST"
    });

    if (!response.ok) throw new Error("Pairing failed");
    savePin(pin);
    pinPanel.hidden = true;
    remoteControl.hidden = false;
    await refreshStatus();
    clearInterval(statusTimer);
    statusTimer = setInterval(refreshStatus, 4000);
  } catch {
    showToast("Pairing failed");
  }
}

async function refreshStatus() {
  if (!session || !pin) return;

  try {
    const response = await fetch(`/api/sessions/${encodeURIComponent(session)}?pin=${encodeURIComponent(pin)}`);
    if (!response.ok) throw new Error("Status failed");
    const data = await response.json();
    hostPlatform = data.platform || "";
    remoteControl.querySelectorAll(".mac-command-key").forEach((button) => {
      button.hidden = hostPlatform !== "darwin";
      if (button.hidden && activeModifiers.has("command")) activeModifiers.delete("command");
    });
    updateModifierButtons();
    renderProfile(data.profile || "basic");
    renderCustomLayout(data.customLayout);
    const helperAge = data.helperSeenAt ? Date.now() - data.helperSeenAt : Number.POSITIVE_INFINITY;
    helperOnline = helperAge < 35000;
    setRemoteStatus(helperOnline ? "Ready" : "Computer offline", helperOnline);
  } catch {
    helperOnline = false;
    setRemoteStatus("Disconnected", false);
  }
}

async function sendCommand(command, button) {
  if (!session || !pin || commandLocked) return;
  if (!helperOnline) {
    showToast("Computer offline");
    refreshStatus();
    return;
  }

  commandLocked = true;
  button?.classList.add("pressed");

  try {
    const response = await fetch(`/api/sessions/${encodeURIComponent(session)}/commands?pin=${encodeURIComponent(pin)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ command })
    });

    if (!response.ok) throw new Error(`Command failed: ${response.status}`);
  } catch {
    helperOnline = false;
    setRemoteStatus("Disconnected", false);
    showToast("Not sent");
  } finally {
    setTimeout(() => {
      button?.classList.remove("pressed");
      commandLocked = false;
    }, 140);
  }
}

pinPanel.addEventListener("submit", (event) => {
  event.preventDefault();
  pair();
});

remoteControl.addEventListener("pointerup", (event) => {
  const shortcutToggle = event.target.closest("[data-shortcuts-toggle]");
  if (shortcutToggle) {
    event.preventDefault();
    const shortcutMenu = document.querySelector("#shortcutMenu");
    shortcutMenu.hidden = !shortcutMenu.hidden;
    shortcutToggle.classList.toggle("is-active", !shortcutMenu.hidden);
    return;
  }

  const modifierButton = event.target.closest("[data-modifier]");
  if (modifierButton) {
    event.preventDefault();
    toggleModifier(modifierButton.dataset.modifier);
    return;
  }

  const button = event.target.closest("[data-command]");
  if (!button) return;
  event.preventDefault();
  const now = Date.now();
  const command = buildKeyboardCommand(button.dataset.command);
  if (lastCommandTap.command === command && now - lastCommandTap.at < 450) return;
  lastCommandTap = { command, at: now };
  sendCommand(command, button);
  if (button.dataset.command.startsWith("key:")) clearModifiers();
});
