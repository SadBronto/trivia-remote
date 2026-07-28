import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import os from "node:os";

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...value] = arg.replace(/^--/, "").split("=");
    return [key, value.length ? value.join("=") : "true"];
  })
);

const server = String(args.server || process.env.REMOTE_SERVER || "http://localhost:5174").replace(/\/$/, "");
const session = String(args.session || process.env.REMOTE_SESSION || "");
const pin = String(args.pin || process.env.REMOTE_PIN || "");
const dryRun = args["dry-run"] === "true" || process.env.REMOTE_DRY_RUN === "1";
const receiver = String(args.receiver || process.env.REMOTE_RECEIVER || os.hostname() || "computer").replace(/[^a-zA-Z0-9_-]+/g, "").slice(0, 48) || "computer";
const receiverName = String(args["receiver-name"] || process.env.REMOTE_RECEIVER_NAME || os.hostname() || "Computer").slice(0, 48);
const platform = os.platform();
const isCli = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isCli && (!session || !pin)) {
  console.error("Missing --session and --pin.");
  console.error("Example: npm run helper -- --server=http://localhost:5174 --session=abc123 --pin=123456");
  process.exit(1);
}

let lastSequence = Number(args.after || 0);

const windowsKeyCodes = {
  slidePrevious: 0x25,
  slideNext: 0x27,
  volumeDown: 0xae,
  volumeUp: 0xaf,
  mute: 0xad,
  trackPrevious: 0xb1,
  playPause: 0xb3,
  trackNext: 0xb0
};

const windowsKeyboardCodes = {
  escape: 0x1b,
  tab: 0x09,
  enter: 0x0d,
  backspace: 0x08,
  space: 0x20,
  arrowleft: 0x25,
  arrowup: 0x26,
  arrowright: 0x27,
  arrowdown: 0x28,
  delete: 0x2e,
  home: 0x24,
  end: 0x23,
  pageup: 0x21,
  pagedown: 0x22,
  minus: 0xbd,
  equal: 0xbb,
  bracketleft: 0xdb,
  bracketright: 0xdd,
  backslash: 0xdc,
  semicolon: 0xba,
  quote: 0xde,
  comma: 0xbc,
  period: 0xbe,
  slash: 0xbf,
  grave: 0xc0
};

for (let code = 65; code <= 90; code += 1) {
  windowsKeyboardCodes[String.fromCharCode(code).toLowerCase()] = code;
}

for (let digit = 0; digit <= 9; digit += 1) {
  windowsKeyboardCodes[String(digit)] = 0x30 + digit;
}

for (let key = 1; key <= 12; key += 1) {
  windowsKeyboardCodes[`f${key}`] = 0x6f + key;
}

const macKeyCodes = {
  slidePrevious: 123,
  slideNext: 124,
  escape: 53,
  tab: 48,
  enter: 36,
  backspace: 51,
  space: 49,
  arrowleft: 123,
  arrowup: 126,
  arrowright: 124,
  arrowdown: 125,
  delete: 117,
  home: 115,
  end: 119,
  pageup: 116,
  pagedown: 121,
  minus: 27,
  equal: 24,
  bracketleft: 33,
  bracketright: 30,
  backslash: 42,
  semicolon: 41,
  quote: 39,
  comma: 43,
  period: 47,
  slash: 44,
  grave: 50,
  f1: 122,
  f2: 120,
  f3: 99,
  f4: 118,
  f5: 96,
  f6: 97,
  f7: 98,
  f8: 100,
  f9: 101,
  f10: 109,
  f11: 103,
  f12: 111
};

const macKeystrokeCharacters = {
  minus: "-",
  equal: "=",
  bracketleft: "[",
  bracketright: "]",
  backslash: "\\",
  semicolon: ";",
  quote: "'",
  comma: ",",
  period: ".",
  slash: "/",
  grave: "`",
  space: " "
};

Object.assign(macKeyCodes, {
  a: 0,
  s: 1,
  d: 2,
  f: 3,
  h: 4,
  g: 5,
  z: 6,
  x: 7,
  c: 8,
  v: 9,
  b: 11,
  q: 12,
  w: 13,
  e: 14,
  r: 15,
  y: 16,
  t: 17,
  "1": 18,
  "2": 19,
  "3": 20,
  "4": 21,
  "6": 22,
  "5": 23,
  "9": 25,
  "7": 26,
  "8": 28,
  "0": 29,
  o: 31,
  u: 32,
  i: 34,
  p: 35,
  l: 37,
  j: 38,
  k: 40,
  n: 45,
  m: 46
});

export function commandLabel(command) {
  if (command.startsWith("key:")) return `key ${command.slice(4)}`;
  return command.replace(/[A-Z]/g, (match) => ` ${match.toLowerCase()}`);
}

function parseKeyCommand(command) {
  if (!command.startsWith("key:")) return null;
  const parts = command.slice(4).toLowerCase().split("+").filter(Boolean);
  if (parts.length === 0) return null;

  const modifiers = [];
  const allowedModifiers = new Set(["ctrl", "shift", "alt", "command"]);
  const key = parts.at(-1);

  for (const part of parts.slice(0, -1)) {
    if (!allowedModifiers.has(part)) return null;
    if (!modifiers.includes(part)) modifiers.push(part);
  }

  return { key, modifiers };
}

async function postSeen() {
  const params = new URLSearchParams({ pin, receiverId: receiver, receiverName });
  await fetch(`${server}/api/sessions/${encodeURIComponent(session)}/helper-seen?${params}`, {
    method: "POST"
  });
}

async function poll() {
  const params = new URLSearchParams({ pin, receiverId: receiver, receiverName, after: String(lastSequence) });
  const url = `${server}/api/sessions/${encodeURIComponent(session)}/helper?${params}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Relay returned ${response.status}`);
  }
  return response.json();
}

async function runPowerShell(script) {
  const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], {
    windowsHide: true,
    timeout: 10000
  });
  return stdout;
}

async function runOsaScript(script) {
  const { stdout } = await execFileAsync("osascript", ["-e", script], {
    timeout: 10000
  });
  return stdout;
}

async function runJxaScript(script) {
  try {
    const { stdout } = await execFileAsync("osascript", ["-l", "JavaScript", "-e", script], {
      timeout: 10000
    });
    return stdout;
  } catch (error) {
    // Node's default error.message includes the full command and script text;
    // stderr alone is the actual, readable failure reason.
    const detail = String(error.stderr || error.message || "").trim();
    throw new Error(detail || "JXA script failed");
  }
}

function escapeAppleScriptString(value) {
  return String(value || "")
    .replaceAll("\\", "\\\\")
    .replaceAll('"', '\\"');
}

function macModifierList(modifiers = []) {
  return modifiers
    .map((mod) => `${mod === "ctrl" ? "control" : mod === "alt" ? "option" : mod} down`)
    .join(", ");
}

function macUsingClause(modifiers = []) {
  const modifierList = macModifierList(modifiers);
  return modifierList ? ` using {${modifierList}}` : "";
}

function windowsNativeWindowTypeScript() {
  return `
$signature = @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class NativeWindow {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc enumProc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
}
"@
Add-Type -TypeDefinition $signature -ErrorAction SilentlyContinue
`;
}

function windowsFocusHandleScript(hwnd) {
  if (!hwnd) return "";
  return `
${windowsNativeWindowTypeScript()}
$targetHwnd = [IntPtr]${Number(hwnd)}
if ($targetHwnd -ne [IntPtr]::Zero) {
  [NativeWindow]::ShowWindow($targetHwnd, 9) | Out-Null
  [NativeWindow]::SetForegroundWindow($targetHwnd) | Out-Null
  Start-Sleep -Milliseconds 80
}
`;
}

function windowsFocusChromeScript() {
  return `
${windowsNativeWindowTypeScript()}
$patterns = 'Presenter|Google Slides|Presenting|Slides'
$windows = New-Object System.Collections.Generic.List[object]
$callback = [NativeWindow+EnumWindowsProc]{
  param([IntPtr]$hWnd, [IntPtr]$lParam)
  if (-not [NativeWindow]::IsWindowVisible($hWnd)) { return $true }
  $length = [NativeWindow]::GetWindowTextLength($hWnd)
  if ($length -le 0) { return $true }
  $builder = New-Object System.Text.StringBuilder ($length + 1)
  [NativeWindow]::GetWindowText($hWnd, $builder, $builder.Capacity) | Out-Null
  $title = $builder.ToString()
  [uint32]$pid = 0
  [NativeWindow]::GetWindowThreadProcessId($hWnd, [ref]$pid) | Out-Null
  $process = Get-Process -Id $pid -ErrorAction SilentlyContinue
  if ($process -and $process.ProcessName -eq 'chrome') {
    $score = if ($title -match $patterns) { 10 } else { 1 }
    $windows.Add([pscustomobject]@{ Hwnd=$hWnd; Title=$title; Score=$score }) | Out-Null
  }
  return $true
}
[NativeWindow]::EnumWindows($callback, [IntPtr]::Zero) | Out-Null
$window = $windows | Sort-Object Score -Descending | Select-Object -First 1
if ($window) {
  [NativeWindow]::ShowWindow($window.Hwnd, 9) | Out-Null
  [NativeWindow]::SetForegroundWindow($window.Hwnd) | Out-Null
  Start-Sleep -Milliseconds 80
}
`;
}

export async function getActiveWindow() {
  if (platform === "win32") {
    const stdout = await runPowerShell(`
${windowsNativeWindowTypeScript()}
$hWnd = [NativeWindow]::GetForegroundWindow()
$length = [NativeWindow]::GetWindowTextLength($hWnd)
$title = ''
if ($length -gt 0) {
  $builder = New-Object System.Text.StringBuilder ($length + 1)
  [NativeWindow]::GetWindowText($hWnd, $builder, $builder.Capacity) | Out-Null
  $title = $builder.ToString()
}
[uint32]$pid = 0
[NativeWindow]::GetWindowThreadProcessId($hWnd, [ref]$pid) | Out-Null
$process = Get-Process -Id $pid -ErrorAction SilentlyContinue
[pscustomobject]@{
  hwnd = $hWnd.ToInt64()
  title = $title
  process = if ($process) { $process.ProcessName } else { '' }
} | ConvertTo-Json -Compress
`);

    return JSON.parse(stdout);
  }

  if (platform === "darwin") {
    const stdout = await runOsaScript(`
set AppleScript's text item delimiters to tab
tell application "System Events"
  set frontApp to first application process whose frontmost is true
  set appName to name of frontApp
  set appPid to unix id of frontApp
  set windowTitle to ""
  if (count of windows of frontApp) > 0 then
    set windowTitle to name of front window of frontApp
  end if
end tell
return appName & tab & windowTitle & tab & appPid
`);
    const [processName = "", title = "", pid = ""] = stdout.trimEnd().split("\t");
    return {
      platform: "darwin",
      process: processName,
      title,
      appName: processName,
      windowTitle: title,
      pid: Number(pid) || null
    };
  }

  throw new Error(`Window locking is not implemented on ${platform}`);
}

function windowsTapKeyScript(vkCode, modifiers = []) {
  const modifierCodes = {
    ctrl: 0x11,
    shift: 0x10,
    alt: 0x12,
    command: 0x11
  };
  const downMods = modifiers.map((mod) => `[NativeKeyboard]::keybd_event(${modifierCodes[mod]}, 0, 0, [UIntPtr]::Zero)`).join("\n");
  const upMods = modifiers
    .slice()
    .reverse()
    .map((mod) => `[NativeKeyboard]::keybd_event(${modifierCodes[mod]}, 0, 2, [UIntPtr]::Zero)`)
    .join("\n");

  return `
$signature = @"
using System;
using System.Runtime.InteropServices;
public class NativeKeyboard {
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
"@
Add-Type -TypeDefinition $signature -ErrorAction SilentlyContinue
${downMods}
[NativeKeyboard]::keybd_event(${vkCode}, 0, 0, [UIntPtr]::Zero)
Start-Sleep -Milliseconds 40
[NativeKeyboard]::keybd_event(${vkCode}, 0, 2, [UIntPtr]::Zero)
${upMods}
`;
}

async function executeWindows(command, options = {}) {
  const keyCommand = parseKeyCommand(command);
  if (keyCommand) {
    const vkCode = windowsKeyboardCodes[keyCommand.key];
    if (!vkCode) throw new Error(`Unsupported Windows key: ${keyCommand.key}`);
    const focusScript = options.targetWindowHwnd ? windowsFocusHandleScript(options.targetWindowHwnd) : "";
    await runPowerShell(focusScript + windowsTapKeyScript(vkCode, keyCommand.modifiers));
    return;
  }

  const focusScript = options.targetWindowHwnd ? windowsFocusHandleScript(options.targetWindowHwnd) : windowsFocusChromeScript();

  if (command === "fullscreen") {
    await runPowerShell(focusScript + windowsTapKeyScript(0x46, ["ctrl", "shift"]));
    return;
  }

  if (command === "slidePrevious" || command === "slideNext") {
    await runPowerShell(focusScript + windowsTapKeyScript(windowsKeyCodes[command]));
    return;
  }

  const vkCode = windowsKeyCodes[command];
  if (!vkCode) throw new Error(`Unsupported Windows command: ${command}`);
  await runPowerShell(windowsTapKeyScript(vkCode));
}

function macInputHelperPath() {
  const helperPath = join(__dirname, "..", "build", "mac-input-helper");
  return existsSync(helperPath) ? helperPath : "";
}

function macTargetArgs(options = {}) {
  const target = options.targetWindow;
  if (!target || target.platform !== "darwin") return [];
  if (target.pid) return ["--target-pid", String(target.pid), "--focus"];
  const appName = target.appName || target.process;
  return appName ? ["--target-app", appName, "--focus"] : [];
}

async function runMacInputHelper(args) {
  const helperPath = macInputHelperPath();
  if (!helperPath) {
    throw new Error("Mac input helper is missing. Rebuild the Mac app with npm run build:mac.");
  }

  try {
    const { stdout } = await execFileAsync(helperPath, args, { timeout: 10000 });
    return stdout;
  } catch (error) {
    const detail = [error.stderr, error.stdout, error.message].filter(Boolean).join("\n").trim();
    throw new Error(detail || "Mac input helper failed");
  }
}

async function executeMacKey(key, modifiers = [], options = {}) {
  const keyCode = macKeyCodes[key];
  if (keyCode === undefined) throw new Error(`Unsupported macOS key: ${key}`);
  await runMacInputHelper([
    ...macTargetArgs(options),
    "--command",
    "key",
    "--key-code",
    String(keyCode),
    "--modifiers",
    modifiers.join(",")
  ]);
}

async function tryMacPlayPauseApp(options = {}) {
  const log = options.log || (() => {});
  const mediaApps = ["Spotify", "Music", "iTunes"];

  // Play/Pause is a toggle, so blindly sending both the generic media key and an
  // app-specific command risks firing twice and cancelling out (looks like
  // nothing happened, the worst failure mode - worse than either alone). Instead
  // of guessing, read the app's actual current player state via JXA and send the
  // deterministic opposite action (play or pause, not playpause), so there is
  // never more than one real action for a given press. Falls back to the blind
  // generic key only when no scriptable player is found running.
  const script = `
function run() {
  var apps = ${JSON.stringify(mediaApps)};
  for (var i = 0; i < apps.length; i++) {
    var appName = apps[i];
    var app;
    try {
      app = Application(appName);
      if (!app.running()) continue;
    } catch (e) {
      continue;
    }
    try {
      var state = app.playerState();
      if (state === "playing") {
        app.pause();
      } else {
        app.play();
      }
      return "handled:" + appName + ":" + state;
    } catch (e) {
      return "failed:" + appName + ":" + e.message;
    }
  }
  return "unhandled";
}
`;

  const stdout = await runJxaScript(script).catch((error) => `scripterror:${error.message}`);
  const result = stdout.trim();

  if (result.startsWith("handled:")) {
    const [, appName, priorState] = result.split(":");
    log(`Mac media: playPause sent to ${appName} via JXA (was ${priorState}).`);
    return true;
  }

  if (result.startsWith("failed:")) {
    log(`Mac media: app-specific playPause failed (${result.slice(7)}).`);
    return false;
  }

  if (result.startsWith("scripterror:")) {
    log(`Mac media: app-specific playPause lookup failed (${result.slice(12)}).`);
    return false;
  }

  log("Mac media: no running Spotify/Music/iTunes found for playPause.");
  return false;
}

async function tryMacMediaApp(command, options = {}) {
  const jxaMethods = {
    trackPrevious: "previousTrack",
    trackNext: "nextTrack"
  };
  const method = jxaMethods[command];
  if (!method) return false;
  const log = options.log || (() => {});
  const mediaApps = ["Spotify", "Music", "iTunes"];

  // Uses JXA (JavaScript for Automation), not AppleScript. Two prior attempts at
  // this used AppleScript's English-like grammar - first "tell application
  // (mediaApp as text) to next track" (dynamic target), then a literal
  // "tell application "Spotify" to next track" one-liner, then a literal block
  // form - and all three failed to compile, with the compiler tripping
  // specifically on the word "track" (confirmed by counting characters to the
  // exact reported error position, not guessed). AppleScript apparently cannot
  // reliably parse "next track"/"previous track" as Spotify's own two-word verb
  // regardless of how the app is targeted. JXA calls the same underlying command
  // as a plain JS method (app.nextTrack()), which has no such grammar to trip on.
  const script = `
function run() {
  var apps = ${JSON.stringify(mediaApps)};
  for (var i = 0; i < apps.length; i++) {
    var appName = apps[i];
    var app;
    try {
      app = Application(appName);
      if (!app.running()) continue;
    } catch (e) {
      continue;
    }
    try {
      app.${method}();
      return "handled:" + appName;
    } catch (e) {
      return "failed:" + appName + ":" + e.message;
    }
  }
  return "unhandled";
}
`;

  const stdout = await runJxaScript(script).catch((error) => `scripterror:${error.message}`);
  const result = stdout.trim();

  if (result.startsWith("handled:")) {
    log(`Mac media: ${command} sent to ${result.slice(8)} via JXA.`);
    return true;
  }

  if (result.startsWith("failed:")) {
    log(`Mac media: app-specific nudge for ${command} failed (${result.slice(7)}).`);
    return false;
  }

  if (result.startsWith("scripterror:")) {
    log(`Mac media: app-specific nudge lookup failed (${result.slice(12)}).`);
    return false;
  }

  log("Mac media: no running Spotify/Music/iTunes found for app-specific nudge.");
  return false;
}

async function executeMac(command, options = {}) {
  const keyCommand = parseKeyCommand(command);
  if (keyCommand) {
    await executeMacKey(keyCommand.key, keyCommand.modifiers, options);
    return;
  }

  if (command === "fullscreen") {
    // Cmd+Shift+F is the in-app "make the slideshow full screen" shortcut (the
    // Mac equivalent of the Windows build's Ctrl+Shift+F), a normal per-app
    // keystroke the browser tab's own JS handles - not the OS-level Cmd+Ctrl+F
    // window-manager fullscreen, which takes over the whole browser chrome.
    await executeMacKey("f", ["shift", "command"], options);
    return;
  }

  if (command === "slidePrevious" || command === "slideNext") {
    await executeMacKey(command, [], options);
    return;
  }

  if (command === "volumeDown") {
    await runOsaScript(`
set currentVolume to output volume of (get volume settings)
set volume output volume (currentVolume - 8)
`);
    return;
  }

  if (command === "volumeUp") {
    await runOsaScript(`
set currentVolume to output volume of (get volume settings)
set volume output volume (currentVolume + 8)
`);
    return;
  }

  if (command === "mute") {
    await runOsaScript(`
set mutedNow to output muted of (get volume settings)
set volume output muted (not mutedNow)
`);
    return;
  }

  const genericMediaKeys = {
    trackPrevious: 18,
    playPause: 16,
    trackNext: 17
  };
  const mediaKey = genericMediaKeys[command];
  if (!mediaKey) throw new Error(`Unsupported macOS command: ${command}`);

  if (command === "playPause") {
    // Play/Pause is deterministic when a scriptable player is running (see
    // tryMacPlayPauseApp), so try that first and only fall back to the blind
    // generic media key - which has repeatedly proven unreliable on its own -
    // for players we cannot introspect (browser-based, VLC, QuickTime, etc.).
    if (await tryMacPlayPauseApp(options)) return;
    options.log?.(`Mac media: posting system media key for ${command}.`);
    await runMacInputHelper(["--command", "media", "--media-key", String(mediaKey)]);
    return;
  }

  // Generic OS-level media key is the primary path for Next/Previous: it behaves
  // like a hardware media key and works with whatever app currently owns Now
  // Playing (Spotify, Apple Music, Pandora in a browser, VLC, QuickTime, local
  // files, etc.), so it always runs first. App-specific control is only a
  // supplemental nudge afterward, since a duplicate skip is a much smaller
  // problem than a duplicate play/pause toggle cancelling itself out.
  options.log?.(`Mac media: posting system media key for ${command}.`);
  await runMacInputHelper(["--command", "media", "--media-key", String(mediaKey)]);
  await tryMacMediaApp(command, options);
}

export async function executeCommand(command, options = {}) {
  const shouldDryRun = options.dryRun ?? dryRun;
  const log = options.log || console.log;

  if (shouldDryRun) {
    log(`[dry-run] ${commandLabel(command)}`);
    return;
  }

  if (platform === "win32") {
    await executeWindows(command, options);
    return;
  }

  if (platform === "darwin") {
    await executeMac(command, options);
    return;
  }

  throw new Error(`Unsupported helper platform: ${platform}`);
}

async function main() {
  console.log(`Helper connected to ${server} session ${session}.`);
  if (dryRun) console.log("Dry run enabled. Commands will be logged, not executed.");
  await postSeen().catch((error) => console.warn(`Initial helper heartbeat failed: ${error.message}`));

  while (true) {
    try {
      const payload = await poll();
      for (const entry of payload.commands || []) {
        lastSequence = Math.max(lastSequence, entry.sequence);
        console.log(`Executing ${entry.sequence}: ${commandLabel(entry.command)}`);
        await executeCommand(entry.command);
      }
    } catch (error) {
      console.error(`Helper error: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

if (isCli) {
  main();
}
