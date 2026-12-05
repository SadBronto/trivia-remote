var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
import { DurableObject } from "cloudflare:workers";
var SESSION_TTL_MS = 1e3 * 60 * 60 * 12;
var MAX_COMMANDS = 200;
var profileNames = /* @__PURE__ */ new Set(["basic", "keyboard", "custom"]);
var joinCodeWords = [
  "AMBER",
  "ANCHOR",
  "ARCADE",
  "ATLAS",
  "BANNER",
  "BEACON",
  "BIRCH",
  "BLUE",
  "BRASS",
  "BRIDGE",
  "CABIN",
  "CANYON",
  "CARBON",
  "CEDAR",
  "CHERRY",
  "CINDER",
  "CIRCLE",
  "CLOUD",
  "COBALT",
  "COMET",
  "COPPER",
  "CORAL",
  "DELTA",
  "EMBER",
  "FALCON",
  "FIELD",
  "FLINT",
  "FOREST",
  "GALAXY",
  "GARDEN",
  "GOLD",
  "GRANITE",
  "HARBOR",
  "HAZEL",
  "HORIZON",
  "IVORY",
  "JASPER",
  "LAMP",
  "LANTERN",
  "LAUREL",
  "MAGNET",
  "MARBLE",
  "MERCURY",
  "MESA",
  "MIDNIGHT",
  "NOVA",
  "ONYX",
  "ORBIT",
  "PEPPER",
  "PINE",
  "QUARTZ",
  "RAVEN",
  "RIVER",
  "ROCKET",
  "RUBY",
  "SABLE",
  "SHADOW",
  "SILVER",
  "SPARK",
  "SUMMIT",
  "THUNDER",
  "TIMBER",
  "VIOLET",
  "WILLOW"
];
var allowedCommands = /* @__PURE__ */ new Set([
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
var allowedKeyNames = /* @__PURE__ */ new Set([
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
for (let code = 97; code <= 122; code += 1) {
  allowedKeyNames.add(String.fromCharCode(code));
}
for (let digit = 0; digit <= 9; digit += 1) {
  allowedKeyNames.add(String(digit));
}
for (let key = 1; key <= 12; key += 1) {
  allowedKeyNames.add(`f${key}`);
}
function isAllowedCommand(command) {
  if (allowedCommands.has(command)) return true;
  if (!command.startsWith("key:")) return false;
  const parts = command.slice(4).toLowerCase().split("+").filter(Boolean);
  if (parts.length === 0) return false;
  const key = parts.at(-1);
  const modifiers = parts.slice(0, -1);
  return modifiers.every((modifier) => ["ctrl", "shift", "alt"].includes(modifier)) && allowedKeyNames.has(key);
}
__name(isAllowedCommand, "isAllowedCommand");
function sanitizeCustomLayout(layout) {
  const rows = Math.max(1, Math.min(8, Number(layout?.rows || 4)));
  const cols = Math.max(1, Math.min(3, Number(layout?.cols || 3)));
  const sourceButtons = Array.isArray(layout?.buttons) ? layout.buttons : [];
  const buttons = [];
  for (let index = 0; index < rows * cols; index += 1) {
    const source = sourceButtons[index] || {};
    const command = String(source.command || "");
    const safeCommand = isAllowedCommand(command) ? command : "";
    buttons.push({
      label: String(source.label || "").slice(0, 24),
      command: safeCommand
    });
  }
  return {
    name: String(layout?.name || "Custom Remote").slice(0, 36),
    rows,
    cols,
    buttons: buttons.slice(0, rows * cols)
  };
}
__name(sanitizeCustomLayout, "sanitizeCustomLayout");
var remoteHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>Trivia Remote</title>
    <link rel="stylesheet" href="/styles.css">
  </head>
  <body class="remote-page">
    <main class="remote-shell" id="remoteShell">
      <form class="pin-panel" id="pinPanel">
        <img src="/icon.svg" alt="" class="pin-logo">
        <h1>Pair Remote</h1>
        <label>
          <span>PIN</span>
          <input id="pinInput" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required>
        </label>
        <button type="submit">Pair</button>
      </form>

      <section class="remote-control" id="remoteControl" hidden>
        <div class="remote-status" id="remoteStatus">Connecting</div>
        <div class="remote-profile" id="basicProfile">
          <div class="utility-strip" aria-label="Media controls">
            <button data-command="fullscreen" aria-label="Enter fullscreen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
            <button data-command="volumeDown" aria-label="Volume down"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15h4l5 4V5L8 9H4z"/><path d="M17 9a5 5 0 0 1 0 6"/></svg></button>
            <button data-command="volumeUp" aria-label="Volume up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15h4l5 4V5L8 9H4z"/><path d="M17 7a7 7 0 0 1 0 10"/><path d="M19.5 4.5a11 11 0 0 1 0 15"/></svg></button>
            <button data-command="mute" aria-label="Mute"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15h4l5 4V5L8 9H4z"/><path d="m18 9 4 6"/><path d="m22 9-4 6"/></svg></button>
            <button data-command="trackPrevious" aria-label="Previous song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14"/><path d="m19 6-9 6 9 6z"/></svg></button>
            <button data-command="playPause" aria-label="Play pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 9 7-9 7z"/><path d="M18 5v14"/><path d="M21 5v14"/></svg></button>
            <button data-command="trackNext" aria-label="Next song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 6 9 6-9 6z"/><path d="M18 5v14"/></svg></button>
          </div>
          <div class="slide-grid">
            <button class="slide-button previous" data-command="slidePrevious" aria-label="Previous slide"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
            <button class="slide-button next" data-command="slideNext" aria-label="Next slide"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
          </div>
        </div>

        <div class="remote-profile keyboard-profile" id="keyboardProfile" hidden>
          <div class="utility-strip keyboard-utility-strip" aria-label="Media controls">
            <button data-command="fullscreen" aria-label="Enter fullscreen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
            <button data-command="volumeDown" aria-label="Volume down"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15h4l5 4V5L8 9H4z"/><path d="M17 9a5 5 0 0 1 0 6"/></svg></button>
            <button data-command="volumeUp" aria-label="Volume up"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15h4l5 4V5L8 9H4z"/><path d="M17 7a7 7 0 0 1 0 10"/><path d="M19.5 4.5a11 11 0 0 1 0 15"/></svg></button>
            <button data-command="mute" aria-label="Mute"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15h4l5 4V5L8 9H4z"/><path d="m18 9 4 6"/><path d="m22 9-4 6"/></svg></button>
            <button data-command="trackPrevious" aria-label="Previous song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14"/><path d="m19 6-9 6 9 6z"/></svg></button>
            <button data-command="playPause" aria-label="Play pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 9 7-9 7z"/><path d="M18 5v14"/><path d="M21 5v14"/></svg></button>
            <button data-command="trackNext" aria-label="Next song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 6 9 6-9 6z"/><path d="M18 5v14"/></svg></button>
          </div>
          <div class="keyboard-board" aria-label="Keyboard controls">
            <div class="shortcut-menu" id="shortcutMenu" hidden>
              <button data-command="key:arrowleft">Left</button>
              <button data-command="key:arrowright">Right</button>
              <button data-command="key:arrowup">Up</button>
              <button data-command="key:arrowdown">Down</button>
              <button data-command="key:home">Home</button>
              <button data-command="key:end">End</button>
              <button data-command="key:ctrl+c">Copy</button>
              <button data-command="key:ctrl+v">Paste</button>
              <button data-command="key:ctrl+x">Cut</button>
              <button data-command="key:ctrl+z">Undo</button>
              <button data-command="key:ctrl+y">Redo</button>
              <button data-command="key:ctrl+a">Select All</button>
            </div>
            <div class="keyboard-row utility-row">
              <button class="key key-utility" data-command="key:escape">Esc</button>
              <button class="key key-utility" data-command="key:tab">Tab</button>
              <button class="key key-utility" data-modifier="ctrl">Ctrl</button>
              <button class="key key-utility" data-modifier="alt">Alt</button>
              <button class="key key-utility" data-command="key:enter">Enter</button>
            </div>
            <div class="keyboard-row number-row">
              <button class="key" data-command="key:1">1</button>
              <button class="key" data-command="key:2">2</button>
              <button class="key" data-command="key:3">3</button>
              <button class="key" data-command="key:4">4</button>
              <button class="key" data-command="key:5">5</button>
              <button class="key" data-command="key:6">6</button>
              <button class="key" data-command="key:7">7</button>
              <button class="key" data-command="key:8">8</button>
              <button class="key" data-command="key:9">9</button>
              <button class="key" data-command="key:0">0</button>
            </div>
            <div class="keyboard-row letter-row">
              <button class="key" data-command="key:q">Q</button>
              <button class="key" data-command="key:w">W</button>
              <button class="key" data-command="key:e">E</button>
              <button class="key" data-command="key:r">R</button>
              <button class="key" data-command="key:t">T</button>
              <button class="key" data-command="key:y">Y</button>
              <button class="key" data-command="key:u">U</button>
              <button class="key" data-command="key:i">I</button>
              <button class="key" data-command="key:o">O</button>
              <button class="key" data-command="key:p">P</button>
            </div>
            <div class="keyboard-row letter-row inset-row">
              <button class="key" data-command="key:a">A</button>
              <button class="key" data-command="key:s">S</button>
              <button class="key" data-command="key:d">D</button>
              <button class="key" data-command="key:f">F</button>
              <button class="key" data-command="key:g">G</button>
              <button class="key" data-command="key:h">H</button>
              <button class="key" data-command="key:j">J</button>
              <button class="key" data-command="key:k">K</button>
              <button class="key" data-command="key:l">L</button>
            </div>
            <div class="keyboard-row letter-row">
              <button class="key key-wide" data-modifier="shift">Shift</button>
              <button class="key" data-command="key:z">Z</button>
              <button class="key" data-command="key:x">X</button>
              <button class="key" data-command="key:c">C</button>
              <button class="key" data-command="key:v">V</button>
              <button class="key" data-command="key:b">B</button>
              <button class="key" data-command="key:n">N</button>
              <button class="key" data-command="key:m">M</button>
              <button class="key key-wide" data-command="key:backspace">Bksp</button>
            </div>
            <div class="keyboard-row bottom-row">
              <button class="key key-utility" data-command="key:comma">,</button>
              <button class="key key-space" data-command="key:space">Space</button>
              <button class="key key-utility" data-command="key:period">.</button>
              <button class="key key-utility shortcut-toggle" data-shortcuts-toggle="true">Shortcuts</button>
            </div>
          </div>
        </div>

        <div class="remote-profile custom-profile" id="customProfile" hidden>
          <div class="custom-remote-grid" id="customRemoteGrid"></div>
        </div>

        <div class="toast" id="toast" aria-live="polite"></div>
      </section>
    </main>

    <script src="/remote.js"><\/script>
  </body>
</html>
`;
var corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type"
};
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
__name(json, "json");
function html(status, body) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}
__name(html, "html");
function makeId(bytes = 5) {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  let binary = "";
  for (const value of values) binary += String.fromCharCode(value);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
__name(makeId, "makeId");
function makePin() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(values[0] % 1e6).padStart(6, "0");
}
__name(makePin, "makePin");
function randomInt(max) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % max;
}
__name(randomInt, "randomInt");
function makeJoinCode() {
  const first = joinCodeWords[randomInt(joinCodeWords.length)];
  const second = joinCodeWords[randomInt(joinCodeWords.length)];
  const digits = String(randomInt(1e6)).padStart(6, "0");
  return `${first}-${second}-${digits}`;
}
__name(makeJoinCode, "makeJoinCode");
function normalizeJoinCode(value) {
  return String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-").slice(0, 40);
}
__name(normalizeJoinCode, "normalizeJoinCode");
function normalizeRelayOrigin(value) {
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
__name(normalizeRelayOrigin, "normalizeRelayOrigin");
function sanitizeReceiverId(value) {
  const cleaned = String(value || "").replace(/[^a-zA-Z0-9_-]+/g, "").slice(0, 48);
  return cleaned || "default";
}
__name(sanitizeReceiverId, "sanitizeReceiverId");
function sanitizeReceiverName(value) {
  return String(value || "Computer").trim().slice(0, 48) || "Computer";
}
__name(sanitizeReceiverName, "sanitizeReceiverName");
function receiverFromUrl(url) {
  return {
    id: sanitizeReceiverId(url.searchParams.get("receiverId")),
    name: sanitizeReceiverName(url.searchParams.get("receiverName"))
  };
}
__name(receiverFromUrl, "receiverFromUrl");
function touchReceiver(session, receiver, updates = {}) {
  const now = Date.now();
  const id = sanitizeReceiverId(receiver?.id);
  const name = sanitizeReceiverName(receiver?.name);
  if (!session.receivers || typeof session.receivers !== "object") session.receivers = {};
  const existing = session.receivers[id] || {};
  const lastSequence = Math.max(Number(existing.lastSequence || 0), Number(updates.lastSequence || 0));
  session.receivers[id] = {
    id,
    name,
    firstSeenAt: existing.firstSeenAt || now,
    lastSeenAt: now,
    lastSequence,
    lastCommandAt: updates.lastCommandAt || existing.lastCommandAt || null
  };
  session.helperSeenAt = Math.max(Number(session.helperSeenAt || 0), now);
  return session.receivers[id];
}
__name(touchReceiver, "touchReceiver");
function receiverSummaries(session) {
  return Object.values(session.receivers || {}).map((receiver) => ({
    id: receiver.id,
    name: receiver.name,
    firstSeenAt: receiver.firstSeenAt,
    lastSeenAt: receiver.lastSeenAt,
    lastSequence: receiver.lastSequence || 0,
    lastCommandAt: receiver.lastCommandAt || null
  })).sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0));
}
__name(receiverSummaries, "receiverSummaries");
function latestReceiverSeenAt(session) {
  return receiverSummaries(session).reduce((latest, receiver) => Math.max(latest, Number(receiver.lastSeenAt || 0)), Number(session.helperSeenAt || 0));
}
__name(latestReceiverSeenAt, "latestReceiverSeenAt");
function sessionSummary(session) {
  return {
    id: session.id,
    pin: session.pin,
    joinCode: session.joinCode || null,
    createdAt: session.createdAt,
    remoteSeenAt: session.remoteSeenAt,
    helperSeenAt: latestReceiverSeenAt(session),
    receivers: receiverSummaries(session),
    profile: session.profile || "basic",
    customLayout: session.profile === "custom" ? session.customLayout : null,
    commandCount: session.commands.length,
    lastCommandAt: session.lastCommandAt
  };
}
__name(sessionSummary, "sessionSummary");
var JoinDirectory = class extends DurableObject {
  static {
    __name(this, "JoinDirectory");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
  }
  async cleanup() {
    const entries = await this.ctx.storage.list();
    const now = Date.now();
    const deletes = [];
    for (const [key, entry] of entries) {
      if (Number(entry?.expiresAt || 0) < now) deletes.push(key);
    }
    if (deletes.length) await this.ctx.storage.delete(deletes);
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method === "POST" && url.pathname === "/register") {
      await this.cleanup();
      const body = await request.json().catch(() => ({}));
      const joinCode = normalizeJoinCode(body.joinCode);
      const relayUrl = normalizeRelayOrigin(body.relayUrl);
      const sessionId = String(body.sessionId || body.id || "").trim();
      const pin = String(body.pin || "").trim();
      if (!joinCode || !relayUrl || !sessionId || !pin) {
        return json(400, { error: "Invalid join code registration" });
      }
      const entry = {
        joinCode,
        relayUrl,
        sessionId,
        pin,
        name: String(body.name || "Trivia Host").slice(0, 80),
        createdAt: Date.now(),
        expiresAt: Number(body.expiresAt || Date.now() + SESSION_TTL_MS)
      };
      await this.ctx.storage.put(joinCode, entry);
      return json(201, { ok: true, joinCode, expiresAt: entry.expiresAt });
    }
    if (request.method === "GET" && url.pathname.startsWith("/lookup/")) {
      const joinCode = normalizeJoinCode(decodeURIComponent(url.pathname.slice("/lookup/".length)));
      const entry = await this.ctx.storage.get(joinCode);
      if (!entry || Number(entry.expiresAt || 0) < Date.now()) {
        if (entry) await this.ctx.storage.delete(joinCode);
        return json(404, { error: "Join code not found or expired" });
      }
      return json(200, entry);
    }
    return json(404, { error: "Not found" });
  }
};
var TriviaSession = class extends DurableObject {
  static {
    __name(this, "TriviaSession");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx = ctx;
  }
  async loadSession() {
    const session = await this.ctx.storage.get("session");
    if (!session) return null;
    if (session.createdAt < Date.now() - SESSION_TTL_MS) {
      await this.ctx.storage.deleteAll();
      return null;
    }
    return session;
  }
  async saveSession(session) {
    await this.ctx.storage.put("session", session);
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (request.method === "POST" && url.pathname === "/create") {
      const body = await request.json().catch(() => ({}));
      const existing = await this.loadSession();
      if (existing) return json(200, sessionSummary(existing));
      const session2 = {
        id: String(body.id || makeId()),
        pin: String(body.pin || makePin()),
        joinCode: String(body.joinCode || makeJoinCode()),
        name: String(body.name || "Trivia Host").slice(0, 80),
        profile: profileNames.has(body.profile) ? body.profile : "basic",
        customLayout: profileNames.has(body.profile) && body.profile === "custom" ? sanitizeCustomLayout(body.customLayout) : null,
        createdAt: Date.now(),
        remoteSeenAt: null,
        helperSeenAt: null,
        receivers: {},
        lastCommandAt: null,
        nextSequence: 1,
        commands: []
      };
      await this.saveSession(session2);
      return json(201, sessionSummary(session2));
    }
    const session = await this.loadSession();
    if (!session) return json(404, { error: "Not found" });
    const pin = url.searchParams.get("pin");
    if (pin !== session.pin) return json(403, { error: "Invalid PIN" });
    if (request.method === "GET" && url.pathname === "/status") {
      return json(200, sessionSummary(session));
    }
    if (request.method === "POST" && url.pathname === "/remote-seen") {
      session.remoteSeenAt = Date.now();
      await this.saveSession(session);
      return json(200, sessionSummary(session));
    }
    if (request.method === "POST" && url.pathname === "/helper-seen") {
      touchReceiver(session, receiverFromUrl(url));
      await this.saveSession(session);
      return json(200, sessionSummary(session));
    }
    if (request.method === "POST" && url.pathname === "/commands") {
      const body = await request.json().catch(() => ({}));
      const command = String(body.command || "");
      if (!isAllowedCommand(command)) {
        return json(400, { error: "Unsupported command" });
      }
      const entry = {
        sequence: session.nextSequence++,
        command,
        createdAt: Date.now()
      };
      session.commands.push(entry);
      session.commands = session.commands.slice(-MAX_COMMANDS);
      session.lastCommandAt = entry.createdAt;
      session.remoteSeenAt = Date.now();
      await this.saveSession(session);
      return json(202, { ok: true, entry });
    }
    if (request.method === "GET" && url.pathname === "/helper") {
      const after = Number(url.searchParams.get("after") || 0);
      const receiver = receiverFromUrl(url);
      const commands = session.commands.filter((entry) => entry.sequence > after);
      const lastCommand = commands.at(-1);
      touchReceiver(session, receiver, {
        lastSequence: lastCommand ? lastCommand.sequence : after,
        lastCommandAt: lastCommand?.createdAt || null
      });
      await this.saveSession(session);
      return json(200, {
        commands,
        status: sessionSummary(session)
      });
    }
    return json(404, { error: "Not found" });
  }
};
function sessionStub(env, id) {
  return env.SESSIONS.get(env.SESSIONS.idFromName(id));
}
__name(sessionStub, "sessionStub");
function directoryStub(env) {
  return env.JOIN_DIRECTORY.get(env.JOIN_DIRECTORY.idFromName("trivia-remote-join-directory"));
}
__name(directoryStub, "directoryStub");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }
    if (url.pathname === "/" || url.pathname === "/remote" || url.pathname === "/remote.html") {
      return html(200, remoteHtml);
    }
    if (request.method === "GET" && url.pathname === "/api/health") {
      return json(200, { ok: true, relay: "cloudflare" });
    }
    if (request.method === "POST" && url.pathname === "/api/join-codes") {
      return directoryStub(env).fetch(new Request("https://directory/register", request));
    }
    const joinParts = url.pathname.split("/").filter(Boolean);
    if (request.method === "GET" && joinParts[0] === "api" && joinParts[1] === "join-codes" && joinParts[2]) {
      return directoryStub(env).fetch(`https://directory/lookup/${encodeURIComponent(joinParts.slice(2).join("-"))}`);
    }
    if (request.method === "POST" && url.pathname === "/api/sessions") {
      const body = await request.json().catch(() => ({}));
      const id2 = makeId();
      const pin = makePin();
      const joinCode = makeJoinCode();
      const sessionResponse = await sessionStub(env, id2).fetch("https://session/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, id: id2, pin, joinCode })
      });
      if (sessionResponse.ok) {
        await directoryStub(env).fetch("https://directory/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            joinCode,
            relayUrl: url.origin,
            sessionId: id2,
            pin,
            name: body.name,
            expiresAt: Date.now() + SESSION_TTL_MS
          })
        });
      }
      return sessionResponse;
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] !== "api" || parts[1] !== "sessions" || !parts[2]) {
      if (env.ASSETS) return env.ASSETS.fetch(request);
      return json(404, { error: "Not found" });
    }
    const id = parts[2];
    const action = parts[3] || "status";
    const actionPath = {
      "remote-seen": "/remote-seen",
      "helper-seen": "/helper-seen",
      commands: "/commands",
      helper: "/helper"
    }[action] || "/status";
    const durableUrl = new URL(`https://session${actionPath}`);
    durableUrl.search = url.search;
    return sessionStub(env, id).fetch(new Request(durableUrl, request));
  }
};
export {
  JoinDirectory,
  TriviaSession,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
