const createButton = document.querySelector("#createSession");
const details = document.querySelector("#sessionDetails");
const pinValue = document.querySelector("#pinValue");
const remoteUrl = document.querySelector("#remoteUrl");
const relayUrlInput = document.querySelector("#relayUrl");
const helperCommand = document.querySelector("#helperCommand");
const qrCode = document.querySelector("#qrCode");
const connectionModeInputs = [...document.querySelectorAll("input[name='connectionMode']")];
const remoteProfileInputs = [...document.querySelectorAll("input[name='remoteProfile']")];
const localConnectionWarning = document.querySelector("#localConnectionWarning");
const relayConnectionWarning = document.querySelector("#relayConnectionWarning");
const openCloudSetupButton = document.querySelector("#openCloudSetup");
const openCloudSetupForRelayButton = document.querySelector("#openCloudSetupForRelay");
const openCloudSetupFromToolsButton = document.querySelector("#openCloudSetupFromTools");
const cloudSetupDialog = document.querySelector("#cloudSetupDialog");
const closeCloudSetupButton = document.querySelector("#closeCloudSetup");
const setupSteps = [...document.querySelectorAll("[data-setup-step]")];
const setupPreviousButton = document.querySelector("#setupPrevious");
const setupNextButton = document.querySelector("#setupNext");
const setupWorkerName = document.querySelector("#setupWorkerName");
const runCloudLoginButton = document.querySelector("#runCloudLogin");
const runCloudDeployButton = document.querySelector("#runCloudDeploy");
const setupDeployOutput = document.querySelector("#setupDeployOutput");
const setupRelayUrl = document.querySelector("#setupRelayUrl");
const testRelayUrlButton = document.querySelector("#testRelayUrl");
const setupRelayResult = document.querySelector("#setupRelayResult");
const saveRelayFromSetupButton = document.querySelector("#saveRelayFromSetup");
const helperStatus = document.querySelector("#helperStatus");
const remoteStatus = document.querySelector("#remoteStatus");
const appStatus = document.querySelector("#appStatus");
const startHelperButton = document.querySelector("#startHelper");
const stopHelperButton = document.querySelector("#stopHelper");
const lockWindowButton = document.querySelector("#lockWindow");
const quitAppButton = document.querySelector("#quitApp");
const appStatusItem = document.querySelector("#appStatusItem");
const receiverShareServer = document.querySelector("#receiverShareServer");
const receiverShareSession = document.querySelector("#receiverShareSession");
const receiverSharePin = document.querySelector("#receiverSharePin");
const receiverShareJoinCode = document.querySelector("#receiverShareJoinCode");
const receiverList = document.querySelector("#receiverList");
const cloudJoinCode = document.querySelector("#cloudJoinCode");
const joinByCodeButton = document.querySelector("#joinByCode");
const localFindPin = document.querySelector("#localFindPin");
const findLocalShowButton = document.querySelector("#findLocalShow");
const manualJoinDetails = document.querySelector("#manualJoinDetails");
const joinServerUrl = document.querySelector("#joinServerUrl");
const joinSessionId = document.querySelector("#joinSessionId");
const joinPin = document.querySelector("#joinPin");
const joinReceiverButton = document.querySelector("#joinReceiver");
const joinReceiverStatus = document.querySelector("#joinReceiverStatus");
const lockStatus = document.querySelector("#lockStatus");
const lockCountdown = document.querySelector("#lockCountdown");
const lockCountdownValue = document.querySelector("#lockCountdownValue");
const sessionCard = document.querySelector("#sessionCard");
const lockCard = document.querySelector("#lockCard");
const helperStatusItem = document.querySelector("#helperStatusItem");
const remoteStatusItem = document.querySelector("#remoteStatusItem");
const lockStatusItem = document.querySelector("#lockStatusItem");
const customEditor = document.querySelector("#customEditor");
const customLayoutSelect = document.querySelector("#customLayoutSelect");
const customLayoutName = document.querySelector("#customLayoutName");
const customRows = document.querySelector("#customRows");
const customCols = document.querySelector("#customCols");
const customButtonEditor = document.querySelector("#customButtonEditor");
const newCustomLayoutButton = document.querySelector("#newCustomLayout");
const saveCustomLayoutButton = document.querySelector("#saveCustomLayout");
const deleteCustomLayoutButton = document.querySelector("#deleteCustomLayout");
const customGuide = document.querySelector("#customGuide");

let session = null;
let statusTimer = null;
let countdownTimer = null;
let publicOrigin = window.location.origin;
let defaultRelayUrl = "";
let localHelperAvailable = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
let helperRunning = false;
let remoteConnected = false;
let windowLocked = false;
let savedCustomLayouts = [];
let activeCustomLayoutId = "";
let activeCommandRecorder = null;
let saveFeedbackTimer = null;
let setupStepIndex = 0;
let defaultDirectoryUrl = "";
let localDiscoveryFailed = false;

const customLayoutsStorageKey = "trivia-remote-custom-layouts:v1";
const relayUrlStorageKey = "trivia-remote-relay-url";
const builtInCommands = new Set([
  "fullscreen",
  "volumeDown",
  "volumeUp",
  "mute",
  "trackPrevious",
  "playPause",
  "trackNext",
  "slidePrevious",
  "slideNext"
]);
const allowedKeyNames = new Set([
  "escape",
  "tab",
  "enter",
  "backspace",
  "space",
  "arrowleft",
  "arrowup",
  "arrowright",
  "arrowdown",
  "delete",
  "home",
  "end",
  "pageup",
  "pagedown",
  "minus",
  "equal",
  "bracketleft",
  "bracketright",
  "backslash",
  "semicolon",
  "quote",
  "comma",
  "period",
  "slash",
  "grave"
]);
const customActions = [
  ["slideNext", "Next Slide"],
  ["slidePrevious", "Previous Slide"],
  ["fullscreen", "Full Screen"],
  ["key:escape", "Esc"],
  ["key:space", "Space"],
  ["key:enter", "Enter"],
  ["key:tab", "Tab"],
  ["key:backspace", "Backspace"],
  ["key:b", "B"],
  ["key:arrowleft", "Left"],
  ["key:arrowright", "Right"],
  ["key:arrowup", "Up"],
  ["key:arrowdown", "Down"],
  ["volumeDown", "Volume -"],
  ["volumeUp", "Volume +"],
  ["mute", "Mute"],
  ["playPause", "Play/Pause"],
  ["trackPrevious", "Prev Song"],
  ["trackNext", "Next Song"],
  ["key:ctrl+c", "Copy"],
  ["key:ctrl+v", "Paste"],
  ["key:ctrl+x", "Cut"],
  ["key:ctrl+z", "Undo"],
  ["key:ctrl+y", "Redo"],
  ["key:ctrl+a", "Select All"],
  ["key:command+c", "Mac Copy"],
  ["key:command+v", "Mac Paste"],
  ["key:command+x", "Mac Cut"],
  ["key:command+z", "Mac Undo"],
  ["key:command+a", "Mac Select All"],
  ["key:home", "Home"],
  ["key:end", "End"],
  ["key:pageup", "Page Up"],
  ["key:pagedown", "Page Down"]
];

for (let code = 65; code <= 90; code += 1) {
  const letter = String.fromCharCode(code);
  if (letter !== "B") customActions.push([`key:${letter.toLowerCase()}`, letter]);
  allowedKeyNames.add(letter.toLowerCase());
}

for (let digit = 0; digit <= 9; digit += 1) {
  allowedKeyNames.add(String(digit));
}

for (let key = 1; key <= 12; key += 1) {
  allowedKeyNames.add(`f${key}`);
}

const actionLabelByCommand = new Map(customActions.map(([command, label]) => [command, label]));
const specialKeyNames = new Map([
  ["Escape", "escape"],
  ["Tab", "tab"],
  ["Enter", "enter"],
  ["Backspace", "backspace"],
  [" ", "space"],
  ["Spacebar", "space"],
  ["ArrowLeft", "arrowleft"],
  ["ArrowUp", "arrowup"],
  ["ArrowRight", "arrowright"],
  ["ArrowDown", "arrowdown"],
  ["Delete", "delete"],
  ["Home", "home"],
  ["End", "end"],
  ["PageUp", "pageup"],
  ["PageDown", "pagedown"]
]);
const codeKeyNames = new Map([
  ["Minus", "minus"],
  ["Equal", "equal"],
  ["BracketLeft", "bracketleft"],
  ["BracketRight", "bracketright"],
  ["Backslash", "backslash"],
  ["Semicolon", "semicolon"],
  ["Quote", "quote"],
  ["Comma", "comma"],
  ["Period", "period"],
  ["Slash", "slash"],
  ["Backquote", "grave"]
]);

function isAllowedCustomCommand(command) {
  if (builtInCommands.has(command)) return true;
  if (!command.startsWith("key:")) return false;
  const parts = command.slice(4).toLowerCase().split("+").filter(Boolean);
  if (parts.length === 0) return false;
  const key = parts.at(-1);
  const modifiers = parts.slice(0, -1);
  return modifiers.every((modifier) => ["ctrl", "shift", "alt", "command"].includes(modifier)) && allowedKeyNames.has(key);
}

function normalizeCustomCommand(command) {
  const raw = String(command || "").trim();
  if (!raw) return "";
  if (builtInCommands.has(raw)) return raw;
  const value = raw.toLowerCase();
  return isAllowedCustomCommand(value) ? value : "";
}

function commandDisplay(command) {
  if (!command) return "";
  if (actionLabelByCommand.has(command)) return actionLabelByCommand.get(command);
  if (!command.startsWith("key:")) return command;
  return command
    .slice(4)
    .split("+")
    .map((part) => {
      const labels = {
        ctrl: "Ctrl",
        alt: "Alt",
        shift: "Shift",
        command: "Cmd",
        escape: "Esc",
        space: "Space",
        arrowleft: "Left",
        arrowright: "Right",
        arrowup: "Up",
        arrowdown: "Down",
        pageup: "Page Up",
        pagedown: "Page Down",
        bracketleft: "[",
        bracketright: "]",
        backslash: "\\",
        semicolon: ";",
        quote: "'",
        comma: ",",
        period: ".",
        slash: "/",
        grave: "`",
        minus: "-",
        equal: "="
      };
      return labels[part] || part.toUpperCase();
    })
    .join(" + ");
}

function keyNameFromEvent(event) {
  if (["Control", "Shift", "Alt", "Meta"].includes(event.key)) return "";
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(event.code)) return event.code.slice(5);
  if (/^F([1-9]|1[0-2])$/.test(event.key)) return event.key.toLowerCase();
  if (specialKeyNames.has(event.key)) return specialKeyNames.get(event.key);
  if (codeKeyNames.has(event.code)) return codeKeyNames.get(event.code);
  if (/^[a-z0-9]$/i.test(event.key)) return event.key.toLowerCase();
  return "";
}

function commandFromKeyboardEvent(event) {
  const key = keyNameFromEvent(event);
  if (!key) return "";
  const modifiers = [];
  if (event.metaKey) modifiers.push("command");
  if (event.ctrlKey) modifiers.push("ctrl");
  if (event.altKey) modifiers.push("alt");
  if (event.shiftKey) modifiers.push("shift");
  const command = `key:${[...modifiers, key].join("+")}`;
  return isAllowedCustomCommand(command) ? command : "";
}

function quotePowerShell(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function buildRemoteUrl(sessionData) {
  const url = new URL("/remote", sessionData.serverUrl || getSessionServerUrl());
  url.searchParams.set("session", sessionData.id);
  return url.toString();
}

function buildHelperCommand(sessionData) {
  const origin = sessionData.serverUrl || getSessionServerUrl();
  return `npm run helper -- --server=${quotePowerShell(origin)} --session=${quotePowerShell(sessionData.id)} --pin=${quotePowerShell(sessionData.pin)}`;
}

function normalizeOrigin(value) {
  const raw = String(value || "").trim().replace(/\/$/, "");
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return url.origin;
  } catch {
    return "";
  }
}

function normalizeJoinCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 40);
}

function getRelayUrl() {
  return normalizeOrigin(relayUrlInput.value);
}

function getDirectoryUrl() {
  return normalizeOrigin(defaultDirectoryUrl) || getRelayUrl();
}

function saveRelayUrl(value) {
  const relayUrl = normalizeOrigin(value);
  relayUrlInput.value = relayUrl;
  setupRelayUrl.value = relayUrl;
  if (relayUrl) {
    window.localStorage.setItem(relayUrlStorageKey, relayUrl);
  } else {
    window.localStorage.removeItem(relayUrlStorageKey);
  }
  setHelperButtons(helperRunning);
  updateConnectionWarning();
  return relayUrl;
}

function getConnectionMode() {
  return connectionModeInputs.find((input) => input.checked)?.value || "local";
}

function updateConnectionWarning() {
  const relayUrl = getRelayUrl();
  localConnectionWarning.hidden = getConnectionMode() !== "local" || Boolean(relayUrl);
  relayConnectionWarning.hidden = getConnectionMode() !== "relay" || Boolean(relayUrl);
}

function connectionLabel() {
  return getConnectionMode() === "relay" ? "Cloud Backup" : "Local Wi-Fi";
}

function updateConnectionStatus(sessionStatus = null) {
  if (String(session?.mode || "").startsWith("receiver")) {
    const isLocalReceiver =
      session.mode === "receiver-local" ||
      (session.serverUrl?.startsWith("http://") && !session.serverUrl.includes("localhost") && !session.serverUrl.includes("127.0.0.1"));
    setStatus(appStatusItem, isLocalReceiver ? "Local Wi-Fi: Verified" : "Cloud Backup", "good");
    return;
  }

  if (getConnectionMode() === "relay") {
    setStatus(appStatusItem, getRelayUrl() ? "Cloud Backup: Ready" : "Cloud Backup: Setup needed", getRelayUrl() ? "good" : "bad");
    return;
  }

  const receivers = sessionStatus?.receivers || [];
  const extraReceiverOnline = receivers.filter(receiverIsOnline).length > 1;
  const phoneReachedMain = sessionStatus?.remoteSeenAt && Date.now() - sessionStatus.remoteSeenAt < 35000;
  if (phoneReachedMain || extraReceiverOnline) {
    setStatus(appStatusItem, "Local Wi-Fi: Verified", "good");
  } else if (localDiscoveryFailed) {
    setStatus(appStatusItem, "Local Wi-Fi: Discovery failed", "bad");
  } else {
    setStatus(appStatusItem, "Local Wi-Fi: Not verified", "waiting");
  }
}

function getRemoteProfile() {
  return remoteProfileInputs.find((input) => input.checked)?.value || "basic";
}

function getSessionServerUrl() {
  return getConnectionMode() === "relay" ? getRelayUrl() : publicOrigin;
}

function setConnectionMode(mode) {
  const target = connectionModeInputs.find((input) => input.value === mode);
  if (target) target.checked = true;
  updateConnectionStatus();
  updateConnectionWarning();
}

function renderSetupStep() {
  setupSteps.forEach((step) => {
    step.hidden = Number(step.dataset.setupStep) !== setupStepIndex;
  });
  setupPreviousButton.disabled = setupStepIndex === 0;
  setupNextButton.textContent = setupStepIndex >= setupSteps.length - 1 ? "Done" : "Next";
}

function openCloudSetup() {
  setupRelayUrl.value = getRelayUrl();
  setupRelayResult.textContent = setupRelayUrl.value ? "Ready to test." : "Not tested yet.";
  setupStepIndex = 0;
  renderSetupStep();
  if (typeof cloudSetupDialog.showModal === "function") {
    cloudSetupDialog.showModal();
  } else {
    cloudSetupDialog.setAttribute("open", "");
  }
}

function closeCloudSetup() {
  if (typeof cloudSetupDialog.close === "function") {
    cloudSetupDialog.close();
  } else {
    cloudSetupDialog.removeAttribute("open");
  }
}

function sanitizeWorkerNameInput() {
  const normalized = String(setupWorkerName.value || "trivia-remote-relay")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 63);
  setupWorkerName.value = normalized || "trivia-remote-relay";
  return setupWorkerName.value;
}

async function runCloudflareDeploy() {
  const workerName = sanitizeWorkerNameInput();
  runCloudDeployButton.disabled = true;
  setupDeployOutput.textContent = "Starting Cloudflare deploy...\nIf a browser login opens, finish it and return here.";

  try {
    const response = await fetch("/api/cloudflare/deploy", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ workerName })
    });
    const data = await response.json().catch(() => ({}));
    setupDeployOutput.textContent = data.message || data.output || "Deploy complete.";
    if (!response.ok || !data.ok) {
      setupDeployOutput.textContent = data.message || data.error || data.output || "Deploy failed.";
      return;
    }
    if (data.relayUrl) {
      setupRelayUrl.value = data.relayUrl;
      setupRelayResult.textContent = "Deploy found a relay URL. Test it next.";
      setupStepIndex = 2;
      renderSetupStep();
    }
  } catch (error) {
    setupDeployOutput.textContent = `Deploy failed.\n\n${error.message}`;
  } finally {
    runCloudDeployButton.disabled = false;
  }
}

async function runCloudflareLogin() {
  runCloudLoginButton.disabled = true;
  setupDeployOutput.textContent = "Opening Cloudflare login...\nFinish login in the browser, then return here.";

  try {
    const response = await fetch("/api/cloudflare/login", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    setupDeployOutput.textContent =
      data.message ||
      data.error ||
      data.output ||
      (response.ok ? "Cloudflare login opened. Finish it in the browser, then return here." : "Cloudflare login failed.");
    if (data.loginUrl) setupDeployOutput.textContent += `\n\nIf the browser did not open, paste this URL:\n${data.loginUrl}`;
  } catch (error) {
    setupDeployOutput.textContent = `Cloudflare login failed.\n\n${error.message}`;
  } finally {
    runCloudLoginButton.disabled = false;
  }
}

async function testRelayFromSetup() {
  const relayUrl = normalizeOrigin(setupRelayUrl.value);
  setupRelayUrl.value = relayUrl;
  if (!relayUrl) {
    setupRelayResult.textContent = "Enter a valid https:// relay URL.";
    setupRelayResult.className = "setup-result is-bad";
    return false;
  }

  testRelayUrlButton.disabled = true;
  setupRelayResult.textContent = "Testing relay. New Cloudflare Workers can take a few moments...";
  setupRelayResult.className = "setup-result is-waiting";

  try {
    const response = await fetch("/api/relay-test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ relayUrl })
    });
    const data = await response.json().catch(() => ({}));
    const ok = response.ok && data.ok;
    setupRelayResult.textContent = ok
      ? "Relay connected. Session and command delivery verified. Save it next."
      : data.error || "Relay connection test failed.";
    setupRelayResult.className = ok ? "setup-result is-good" : "setup-result is-bad";
    if (ok) {
      setupStepIndex = 3;
      renderSetupStep();
    }
    return ok;
  } catch {
    setupRelayResult.textContent = "Relay test failed. Check the URL and try again.";
    setupRelayResult.className = "setup-result is-bad";
    return false;
  } finally {
    testRelayUrlButton.disabled = false;
  }
}

async function saveRelayFromSetup() {
  const relayUrl = saveRelayUrl(setupRelayUrl.value);
  if (!relayUrl) {
    setupRelayResult.textContent = "Enter a valid relay URL before saving.";
    setupRelayResult.className = "setup-result is-bad";
    setupStepIndex = 2;
    renderSetupStep();
    return;
  }
  setConnectionMode("relay");
  updateConnectionStatus();
  closeCloudSetup();
}

function makeLayoutId() {
  return `layout-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeDefaultCustomLayout() {
  return {
    id: makeLayoutId(),
    name: "My Custom Remote",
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

function normalizeCustomLayout(layout) {
  const rows = Math.max(1, Math.min(8, Number(layout?.rows || 4)));
  const cols = Math.max(1, Math.min(3, Number(layout?.cols || 3)));
  const count = rows * cols;
  const sourceButtons = Array.isArray(layout?.buttons) ? layout.buttons : [];
  const buttons = [];

  for (let index = 0; index < count; index += 1) {
    const source = sourceButtons[index] || {};
    const command = normalizeCustomCommand(source.command);
    const fallbackLabel = commandDisplay(command);
    buttons.push({
      label: String(source.label || fallbackLabel || "").slice(0, 24),
      command
    });
  }

  return {
    id: String(layout?.id || makeLayoutId()),
    name: String(layout?.name || "My Custom Remote").slice(0, 36),
    rows,
    cols,
    buttons
  };
}

function loadSavedCustomLayouts() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(customLayoutsStorageKey) || "[]");
    savedCustomLayouts = Array.isArray(parsed) ? parsed.map(normalizeCustomLayout) : [];
  } catch {
    savedCustomLayouts = [];
  }

  if (savedCustomLayouts.length === 0) savedCustomLayouts = [normalizeCustomLayout(makeDefaultCustomLayout())];
  activeCustomLayoutId = window.localStorage.getItem(`${customLayoutsStorageKey}:active`) || savedCustomLayouts[0].id;
  if (!savedCustomLayouts.some((layout) => layout.id === activeCustomLayoutId)) activeCustomLayoutId = savedCustomLayouts[0].id;
}

function saveCustomLayouts() {
  window.localStorage.setItem(customLayoutsStorageKey, JSON.stringify(savedCustomLayouts));
  window.localStorage.setItem(`${customLayoutsStorageKey}:active`, activeCustomLayoutId);
}

function showSaveFeedback() {
  clearTimeout(saveFeedbackTimer);
  saveCustomLayoutButton.textContent = "Saved";
  saveCustomLayoutButton.classList.add("is-saved");
  saveFeedbackTimer = setTimeout(() => {
    saveCustomLayoutButton.textContent = "Save";
    saveCustomLayoutButton.classList.remove("is-saved");
  }, 1200);
}

function getActiveCustomLayout() {
  return savedCustomLayouts.find((layout) => layout.id === activeCustomLayoutId) || savedCustomLayouts[0];
}

function updateActiveCustomLayout(updater) {
  const index = savedCustomLayouts.findIndex((layout) => layout.id === activeCustomLayoutId);
  if (index < 0) return;
  savedCustomLayouts[index] = normalizeCustomLayout(updater(savedCustomLayouts[index]));
  activeCustomLayoutId = savedCustomLayouts[index].id;
  saveCustomLayouts();
  renderCustomLayoutEditor();
}

function updateCustomButton(index, patch) {
  updateActiveCustomLayout((current) => {
    current.buttons[index] = {
      ...current.buttons[index],
      ...patch
    };
    return current;
  });
}

function renderCustomLayoutSelect() {
  customLayoutSelect.innerHTML = "";
  for (const layout of savedCustomLayouts) {
    const option = document.createElement("option");
    option.value = layout.id;
    option.textContent = layout.name;
    customLayoutSelect.append(option);
  }
  customLayoutSelect.value = activeCustomLayoutId;
}

function renderCustomButtonEditor() {
  const layout = getActiveCustomLayout();
  customButtonEditor.innerHTML = "";
  customButtonEditor.style.setProperty("--custom-editor-cols", String(layout.cols));

  layout.buttons.forEach((button, index) => {
    const item = document.createElement("div");
    item.className = "custom-button-row";

    const label = document.createElement("input");
    label.value = button.label;
    label.placeholder = "<Label>";
    label.maxLength = 24;
    label.setAttribute("aria-label", `Button ${index + 1} label`);
    label.addEventListener("change", () => {
      updateCustomButton(index, { label: label.value });
    });

    const action = document.createElement("select");
    action.setAttribute("aria-label", `Button ${index + 1} preset action`);
    const placeholderOption = document.createElement("option");
    placeholderOption.value = "";
    placeholderOption.textContent = "<Select>";
    action.append(placeholderOption);
    if (button.command && !actionLabelByCommand.has(button.command)) {
      const currentOption = document.createElement("option");
      currentOption.value = button.command;
      currentOption.textContent = commandDisplay(button.command);
      action.append(currentOption);
    }
    for (const [command, text] of customActions) {
      const option = document.createElement("option");
      option.value = command;
      option.textContent = text;
      action.append(option);
    }
    action.value = button.command || "";
    action.addEventListener("change", () => {
      const nextCommand = action.value;
      const nextLabel = label.value || actionLabelByCommand.get(nextCommand) || "";
      updateCustomButton(index, { command: nextCommand, label: nextLabel });
    });

    const recordButton = document.createElement("button");
    recordButton.type = "button";
    recordButton.className = "record-command";
    recordButton.textContent = "<Record>";
    recordButton.title = button.command ? `Current command: ${commandDisplay(button.command)}` : "Capture a key or key combo from this computer.";
    recordButton.addEventListener("click", () => {
      if (activeCommandRecorder) activeCommandRecorder.abort();
      const controller = new AbortController();
      activeCommandRecorder = controller;
      recordButton.textContent = "Press keys";
      recordButton.classList.add("is-recording");

      document.addEventListener(
        "keydown",
        (event) => {
          event.preventDefault();
          event.stopPropagation();
          const command = commandFromKeyboardEvent(event);
          if (!command) return;
          controller.abort();
          activeCommandRecorder = null;
          const nextLabel = label.value || commandDisplay(command);
          updateCustomButton(index, { command, label: nextLabel });
        },
        { capture: true, signal: controller.signal }
      );

      controller.signal.addEventListener(
        "abort",
        () => {
          recordButton.textContent = "<Record>";
          recordButton.classList.remove("is-recording");
        },
        { once: true }
      );
    });

    item.append(label, action, recordButton);
    customButtonEditor.append(item);
  });
}

function renderCustomLayoutEditor() {
  const layout = getActiveCustomLayout();
  const customSelected = getRemoteProfile() === "custom";
  customEditor.hidden = !customSelected;
  customGuide.hidden = !customSelected;
  renderCustomLayoutSelect();
  customLayoutName.value = layout.name;
  customRows.value = String(layout.rows);
  customCols.value = String(layout.cols);
  deleteCustomLayoutButton.disabled = savedCustomLayouts.length < 2;
  renderCustomButtonEditor();
}

function getSessionCustomLayout() {
  if (getRemoteProfile() !== "custom") return null;
  return normalizeCustomLayout(getActiveCustomLayout());
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

function setStatus(item, value, state) {
  item.classList.remove("is-good", "is-waiting", "is-bad");
  item.classList.add(`is-${state}`);
  item.querySelector("strong").textContent = value;
}

function trimTitle(title) {
  if (!title) return "Locked";
  return title.length > 38 ? `${title.slice(0, 35)}...` : title;
}

function updateReadyState() {
  const ready = Boolean(session && helperRunning && remoteConnected && windowLocked);
  document.body.classList.toggle("is-show-ready", ready);
  lockCard.classList.toggle("is-active", Boolean(session && helperRunning && !windowLocked));
  lockCard.classList.toggle("is-complete", windowLocked);
  sessionCard.classList.toggle("is-active", !session || !remoteConnected);
  sessionCard.classList.toggle("is-complete", remoteConnected);
}

function setHelperButtons(running = false) {
  helperRunning = running;
  startHelperButton.disabled = !session || running || !localHelperAvailable;
  stopHelperButton.disabled = !running || !localHelperAvailable;
  lockWindowButton.disabled = !running || !localHelperAvailable;
  startHelperButton.textContent = running ? "Helper Running" : "Start Helper";
  updateConnectionStatus();
  setStatus(helperStatusItem, running ? "Online" : "Waiting", running ? "good" : "waiting");
  updateReadyState();
}

function receiverIsOnline(receiver) {
  return receiver?.lastSeenAt && Date.now() - receiver.lastSeenAt < 35000;
}

function renderSessionShareFields() {
  receiverShareJoinCode.value = session?.joinCode || "";
  receiverShareServer.value = session?.serverUrl || "";
  receiverShareSession.value = session?.id || "";
  receiverSharePin.value = session?.pin || "";
}

function renderReceivers(receivers = []) {
  receiverList.replaceChildren();
  const onlineReceivers = receivers.filter(receiverIsOnline);
  const count = onlineReceivers.length;
  setStatus(helperStatusItem, count ? `${count} Online` : "Waiting", count ? "good" : "waiting");
  helperStatus.textContent = count ? `${count} Online` : "Waiting";

  if (!receivers.length) {
    const empty = document.createElement("p");
    empty.className = "receiver-empty";
    empty.textContent = "No computers have joined this session yet.";
    receiverList.append(empty);
    return;
  }

  for (const receiver of receivers) {
    const item = document.createElement("div");
    item.className = "receiver-item";
    item.classList.toggle("is-online", receiverIsOnline(receiver));

    const name = document.createElement("strong");
    name.textContent = receiver.name || "Computer";

    const meta = document.createElement("span");
    const lastSequence = Number(receiver.lastSequence || 0);
    meta.textContent = receiverIsOnline(receiver)
      ? `Online${lastSequence ? ` - Command ${lastSequence}` : ""}`
      : "Offline";

    item.append(name, meta);
    receiverList.append(item);
  }
}

async function refreshLocalHelper() {
  if (!localHelperAvailable) return;

  try {
    const response = await fetch("/api/local-helper");
    if (!response.ok) throw new Error("Local helper unavailable");
    const data = await response.json();
    const running = Boolean(data.running && data.sessionId === session?.id);
    setHelperButtons(running);
    windowLocked = Boolean(data.targetWindow?.title);
    if (windowLocked) {
      lockStatus.textContent = trimTitle(data.targetWindow.title);
      setStatus(lockStatusItem, "Locked", "good");
    } else {
      lockStatus.textContent = "Not locked";
      setStatus(lockStatusItem, "Not locked", session ? "waiting" : "bad");
    }
  } catch {
    localHelperAvailable = false;
    setHelperButtons(false);
    setStatus(helperStatusItem, "Manual", "waiting");
  }

  updateReadyState();
}

async function startLocalHelper() {
  if (!session || !localHelperAvailable) return;
  startHelperButton.disabled = true;
  startHelperButton.textContent = "Starting";

  try {
    const response = await fetch("/api/local-helper/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session: session.id, pin: session.pin, serverUrl: session.serverUrl })
    });

    if (!response.ok) throw new Error("Unable to start helper");
    setHelperButtons(true);
  } catch {
    localHelperAvailable = false;
    setHelperButtons(false);
  }
}

async function joinResolvedSession({ serverUrl, id, pin, mode = "receiver" }) {
  const data = await fetchJson(`${serverUrl}/api/sessions/${encodeURIComponent(id)}?pin=${encodeURIComponent(pin)}`);
  session = {
    ...data,
    id,
    pin,
    serverUrl,
    mode
  };
  helperCommand.value = buildHelperCommand(session);
  remoteUrl.value = buildRemoteUrl(session);
  pinValue.textContent = pin;
  details.hidden = true;
  renderSessionShareFields();
  await startLocalHelper();

  clearInterval(statusTimer);
  statusTimer = setInterval(refreshStatus, 2500);
  refreshStatus();
}

async function stopLocalHelper() {
  if (!localHelperAvailable) return;
  stopHelperButton.disabled = true;

  try {
    await fetch("/api/local-helper/stop", { method: "POST" });
  } finally {
    windowLocked = false;
    setHelperButtons(false);
    updateReadyState();
  }
}

async function joinThisComputer() {
  const serverUrl = normalizeOrigin(joinServerUrl.value);
  const id = String(joinSessionId.value || "").trim();
  const pin = String(joinPin.value || "").trim();

  joinReceiverStatus.classList.remove("is-good", "is-bad", "is-waiting");
  if (!serverUrl || !id || !pin) {
    joinReceiverStatus.textContent = "Enter the session server, session ID, and PIN.";
    joinReceiverStatus.classList.add("is-bad");
    return;
  }

  joinReceiverButton.disabled = true;
  joinReceiverButton.textContent = "Joining";
  joinReceiverStatus.textContent = "Checking session...";
  joinReceiverStatus.classList.add("is-waiting");

  try {
    await joinResolvedSession({ serverUrl, id, pin, mode: "receiver" });
    joinReceiverStatus.textContent = "Joined. Lock slides on this computer if needed.";
    joinReceiverStatus.classList.remove("is-waiting", "is-bad");
    joinReceiverStatus.classList.add("is-good");
  } catch {
    joinReceiverStatus.textContent = "Could not join. Check the server, session ID, and PIN.";
    joinReceiverStatus.classList.remove("is-waiting");
    joinReceiverStatus.classList.add("is-bad");
  } finally {
    joinReceiverButton.disabled = false;
    joinReceiverButton.textContent = "Join Manually";
  }
}

async function joinByCloudCode() {
  const joinCode = normalizeJoinCode(cloudJoinCode.value);
  const directoryUrl = getDirectoryUrl();
  joinReceiverStatus.classList.remove("is-good", "is-bad", "is-waiting");

  if (!joinCode) {
    joinReceiverStatus.textContent = "Enter the Cloudflare join code from the main device.";
    joinReceiverStatus.classList.add("is-bad");
    return;
  }
  if (!directoryUrl) {
    joinReceiverStatus.textContent = "Cloudflare Backup is not set up on this copy yet. Use manual details or set up Cloudflare Backup.";
    joinReceiverStatus.classList.add("is-bad");
    manualJoinDetails.open = true;
    return;
  }

  joinByCodeButton.disabled = true;
  joinByCodeButton.textContent = "Joining";
  joinReceiverStatus.textContent = "Checking join code...";
  joinReceiverStatus.classList.add("is-waiting");

  try {
    const data = await fetchJson(`${directoryUrl}/api/join-codes/${encodeURIComponent(joinCode)}`);
    await joinResolvedSession({
      serverUrl: normalizeOrigin(data.relayUrl),
      id: data.sessionId,
      pin: data.pin,
      mode: "receiver-cloud"
    });
    joinReceiverStatus.textContent = "Joined through Cloudflare Backup.";
    joinReceiverStatus.classList.remove("is-waiting", "is-bad");
    joinReceiverStatus.classList.add("is-good");
  } catch {
    joinReceiverStatus.textContent = "Could not join. Check the code or make sure the main device is using Cloudflare Backup.";
    joinReceiverStatus.classList.remove("is-waiting");
    joinReceiverStatus.classList.add("is-bad");
  } finally {
    joinByCodeButton.disabled = false;
    joinByCodeButton.textContent = "Join with Code";
  }
}

async function findLocalShow() {
  const pin = String(localFindPin.value || "").trim();
  joinReceiverStatus.classList.remove("is-good", "is-bad", "is-waiting");
  localDiscoveryFailed = false;
  updateConnectionStatus();

  if (!/^\d{6}$/.test(pin)) {
    joinReceiverStatus.textContent = "Enter the 6-digit PIN from the main device.";
    joinReceiverStatus.classList.add("is-bad");
    return;
  }

  findLocalShowButton.disabled = true;
  findLocalShowButton.textContent = "Searching";
  joinReceiverStatus.textContent = "Searching local Wi-Fi...";
  joinReceiverStatus.classList.add("is-waiting");

  try {
    const data = await fetchJson("/api/local-discovery/find", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pin })
    });
    await joinResolvedSession({
      serverUrl: data.session.serverUrl,
      id: data.session.id,
      pin: data.session.pin,
      mode: "receiver-local"
    });
    joinReceiverStatus.textContent = "Found and joined the local show.";
    joinReceiverStatus.classList.remove("is-waiting", "is-bad");
    joinReceiverStatus.classList.add("is-good");
  } catch {
    localDiscoveryFailed = true;
    updateConnectionStatus();
    manualJoinDetails.open = true;
    joinPin.value = pin;
    joinReceiverStatus.textContent =
      "Could not find the main device automatically. This Wi-Fi may block device-to-device connections. Try Cloudflare Backup, or manually enter the connection information below.";
    joinReceiverStatus.classList.remove("is-waiting");
    joinReceiverStatus.classList.add("is-bad");
  } finally {
    findLocalShowButton.disabled = false;
    findLocalShowButton.textContent = "Find Local Show";
  }
}

function startCountdown(seconds) {
  clearInterval(countdownTimer);
  lockCountdown.hidden = false;
  let remaining = seconds;
  lockCountdownValue.textContent = String(remaining);
  countdownTimer = setInterval(() => {
    remaining -= 1;
    lockCountdownValue.textContent = String(Math.max(remaining, 0));
    if (remaining <= 0) {
      clearInterval(countdownTimer);
      lockCountdown.hidden = true;
    }
  }, 1000);
}

async function lockSlideWindow() {
  if (!localHelperAvailable || !helperRunning) return;
  lockWindowButton.disabled = true;
  lockWindowButton.textContent = "Focus Slides";
  lockStatus.textContent = "Focus slide window";
  setStatus(lockStatusItem, "Locking", "waiting");
  startCountdown(4);

  try {
    const response = await fetch("/api/local-helper/lock-window", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ delayMs: 4000 })
    });

    if (!response.ok) throw new Error("Unable to lock window");
    const data = await response.json();
    windowLocked = Boolean(data.targetWindow?.title);
    lockStatus.textContent = windowLocked ? trimTitle(data.targetWindow.title) : "Locked";
    setStatus(lockStatusItem, "Locked", "good");
  } catch {
    windowLocked = false;
    lockStatus.textContent = "Lock failed";
    setStatus(lockStatusItem, "Lock failed", "bad");
  } finally {
    lockWindowButton.textContent = "Lock Slide Window";
    refreshLocalHelper();
  }
}

async function refreshStatus() {
  if (!session) return;
  const response = await fetch(`${session.serverUrl}/api/sessions/${encodeURIComponent(session.id)}?pin=${encodeURIComponent(session.pin)}`);
  if (!response.ok) return;
  const data = await response.json();
  const remoteAge = data.remoteSeenAt ? Date.now() - data.remoteSeenAt : Number.POSITIVE_INFINITY;
  remoteConnected = remoteAge < 35000;
  setStatus(remoteStatusItem, remoteConnected ? "Connected" : "Waiting", remoteConnected ? "good" : "waiting");
  remoteStatus.textContent = remoteConnected ? "Connected" : "Waiting";
  updateConnectionStatus(data);
  await refreshLocalHelper();
  renderReceivers(data.receivers || []);
}

async function registerCloudJoinCode(sessionData) {
  if (!sessionData?.joinCode || getConnectionMode() !== "relay") return;
  const directoryUrl = getDirectoryUrl();
  if (!directoryUrl) return;
  await fetch(`${directoryUrl}/api/join-codes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      joinCode: sessionData.joinCode,
      relayUrl: sessionData.serverUrl,
      sessionId: sessionData.id,
      pin: sessionData.pin,
      name: "Trivia Host"
    })
  }).catch(() => {});
}

async function quitApp() {
  quitAppButton.disabled = true;
  quitAppButton.textContent = "Quitting";

  try {
    await fetch("/api/local-app/quit", { method: "POST" });
  } catch {
    quitAppButton.textContent = "Close";
  }
}

createButton.addEventListener("click", async () => {
  createButton.disabled = true;
  createButton.textContent = "Creating";
  const sessionServerUrl = getSessionServerUrl();
  const mode = getConnectionMode();

  if (mode === "relay" && !sessionServerUrl) {
    createButton.disabled = false;
    createButton.textContent = session ? "Create New QR" : "Create Session";
    updateConnectionStatus();
    return;
  }

  try {
    const profile = getRemoteProfile();
    const customLayout = getSessionCustomLayout();
    session = await fetchJson(`${sessionServerUrl}/api/sessions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Trivia Host", profile, customLayout })
    });
  } catch {
    createButton.disabled = false;
    createButton.textContent = "Create Session";
    setStatus(appStatusItem, "Relay error", "bad");
    return;
  }

  session.serverUrl = sessionServerUrl;
  session.mode = mode;
  session.profile = getRemoteProfile();
  const phoneUrl = buildRemoteUrl(session);

  pinValue.textContent = session.pin;
  remoteUrl.value = phoneUrl;
  helperCommand.value = buildHelperCommand(session);
  receiverShareJoinCode.value = session.joinCode || "";
  joinServerUrl.value = session.serverUrl;
  joinSessionId.value = session.id;
  joinPin.value = session.pin;
  cloudJoinCode.value = session.joinCode || "";
  localFindPin.value = session.pin;
  renderSessionShareFields();
  qrCode.src = `/api/qr?data=${encodeURIComponent(phoneUrl)}`;
  details.hidden = false;
  createButton.disabled = false;
  createButton.textContent = "Create New QR";
  localDiscoveryFailed = false;
  updateConnectionStatus();
  registerCloudJoinCode(session);
  setHelperButtons(false);
  setStatus(remoteStatusItem, "Waiting", "waiting");
  setStatus(lockStatusItem, "Not locked", "waiting");
  startLocalHelper();

  clearInterval(statusTimer);
  statusTimer = setInterval(refreshStatus, 2500);
  refreshStatus();
});

startHelperButton.addEventListener("click", startLocalHelper);
stopHelperButton.addEventListener("click", stopLocalHelper);
lockWindowButton.addEventListener("click", lockSlideWindow);
quitAppButton.addEventListener("click", quitApp);
joinReceiverButton.addEventListener("click", joinThisComputer);
joinByCodeButton.addEventListener("click", joinByCloudCode);
findLocalShowButton.addEventListener("click", findLocalShow);

customLayoutSelect.addEventListener("change", () => {
  activeCustomLayoutId = customLayoutSelect.value;
  saveCustomLayouts();
  renderCustomLayoutEditor();
});

newCustomLayoutButton.addEventListener("click", () => {
  const nextLayout = normalizeCustomLayout({
    ...makeDefaultCustomLayout(),
    name: `Custom Remote ${savedCustomLayouts.length + 1}`
  });
  savedCustomLayouts.push(nextLayout);
  activeCustomLayoutId = nextLayout.id;
  saveCustomLayouts();
  renderCustomLayoutEditor();
});

saveCustomLayoutButton.addEventListener("click", () => {
  updateActiveCustomLayout((layout) => ({
    ...layout,
    name: customLayoutName.value,
    rows: customRows.value,
    cols: customCols.value
  }));
  showSaveFeedback();
});

deleteCustomLayoutButton.addEventListener("click", () => {
  if (savedCustomLayouts.length < 2) return;
  savedCustomLayouts = savedCustomLayouts.filter((layout) => layout.id !== activeCustomLayoutId);
  activeCustomLayoutId = savedCustomLayouts[0].id;
  saveCustomLayouts();
  renderCustomLayoutEditor();
});

customLayoutName.addEventListener("change", () => {
  updateActiveCustomLayout((layout) => ({ ...layout, name: customLayoutName.value }));
});

customRows.addEventListener("change", () => {
  updateActiveCustomLayout((layout) => ({ ...layout, rows: customRows.value }));
});

customCols.addEventListener("change", () => {
  updateActiveCustomLayout((layout) => ({ ...layout, cols: customCols.value }));
});

async function choosePublicOrigin() {
  const host = window.location.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") return;

  try {
    const response = await fetch("/api/network");
    if (!response.ok) return;
    const data = await response.json();
    if (!data.addresses?.length) return;
    const url = new URL(window.location.origin);
    url.hostname = data.addresses[0];
    publicOrigin = url.origin;
  } catch {
    publicOrigin = window.location.origin;
  }
}

async function loadRelayConfig() {
  try {
    const data = await fetchJson("/api/relay-config");
    defaultRelayUrl = normalizeOrigin(data.relayUrl);
    defaultDirectoryUrl = normalizeOrigin(data.directoryUrl);
    relayUrlInput.value = window.localStorage.getItem(relayUrlStorageKey) || defaultRelayUrl;
  } catch {
    relayUrlInput.value = window.localStorage.getItem(relayUrlStorageKey) || "";
  }

  relayUrlInput.addEventListener("change", () => {
    saveRelayUrl(relayUrlInput.value);
  });
}

choosePublicOrigin();
loadRelayConfig();
openCloudSetupButton.addEventListener("click", openCloudSetup);
openCloudSetupForRelayButton.addEventListener("click", openCloudSetup);
openCloudSetupFromToolsButton.addEventListener("click", openCloudSetup);
closeCloudSetupButton.addEventListener("click", closeCloudSetup);
setupPreviousButton.addEventListener("click", () => {
  setupStepIndex = Math.max(0, setupStepIndex - 1);
  renderSetupStep();
});
setupNextButton.addEventListener("click", () => {
  if (setupStepIndex >= setupSteps.length - 1) {
    closeCloudSetup();
    return;
  }
  setupStepIndex = Math.min(setupSteps.length - 1, setupStepIndex + 1);
  renderSetupStep();
});
setupWorkerName.addEventListener("change", sanitizeWorkerNameInput);
runCloudLoginButton.addEventListener("click", runCloudflareLogin);
runCloudDeployButton.addEventListener("click", runCloudflareDeploy);
testRelayUrlButton.addEventListener("click", testRelayFromSetup);
saveRelayFromSetupButton.addEventListener("click", saveRelayFromSetup);
connectionModeInputs.forEach((input) => {
  input.addEventListener("change", () => {
    localDiscoveryFailed = false;
    updateConnectionStatus();
    updateConnectionWarning();
    if (session) createButton.textContent = "Create New QR";
  });
});
remoteProfileInputs.forEach((input) => {
  input.addEventListener("change", renderCustomLayoutEditor);
});
loadSavedCustomLayouts();
renderCustomLayoutEditor();
renderSessionShareFields();
renderReceivers([]);
updateConnectionStatus();
updateConnectionWarning();
setStatus(helperStatusItem, "Waiting", "waiting");
setStatus(remoteStatusItem, "Waiting", "waiting");
setStatus(lockStatusItem, "Not locked", "waiting");
updateReadyState();
