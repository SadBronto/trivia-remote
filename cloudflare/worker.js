import { DurableObject } from "cloudflare:workers";

const SESSION_TTL_MS = 1000 * 60 * 60 * 12;
const MAX_COMMANDS = 200;

const profileNames = new Set(["basic", "keyboard", "custom"]);
const joinCodeWords = [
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

const allowedCommands = new Set([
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
  return modifiers.every((modifier) => ["ctrl", "shift", "alt", "command"].includes(modifier)) && allowedKeyNames.has(key);
}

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

const corsHeaders = {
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


function makeId(bytes = 5) {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  let binary = "";
  for (const value of values) binary += String.fromCharCode(value);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function makePin() {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(values[0] % 1000000).padStart(6, "0");
}

function randomInt(max) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % max;
}

function makeJoinCode() {
  const first = joinCodeWords[randomInt(joinCodeWords.length)];
  const second = joinCodeWords[randomInt(joinCodeWords.length)];
  const digits = String(randomInt(1000000)).padStart(6, "0");
  return `${first}-${second}-${digits}`;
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

function sanitizeReceiverId(value) {
  const cleaned = String(value || "")
    .replace(/[^a-zA-Z0-9_-]+/g, "")
    .slice(0, 48);
  return cleaned || "default";
}

function sanitizeReceiverName(value) {
  return String(value || "Computer").trim().slice(0, 48) || "Computer";
}

function receiverFromUrl(url) {
  return {
    id: sanitizeReceiverId(url.searchParams.get("receiverId")),
    name: sanitizeReceiverName(url.searchParams.get("receiverName"))
  };
}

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

function receiverSummaries(session) {
  return Object.values(session.receivers || {})
    .map((receiver) => ({
      id: receiver.id,
      name: receiver.name,
      firstSeenAt: receiver.firstSeenAt,
      lastSeenAt: receiver.lastSeenAt,
      lastSequence: receiver.lastSequence || 0,
      lastCommandAt: receiver.lastCommandAt || null
    }))
    .sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0));
}

function latestReceiverSeenAt(session) {
  return receiverSummaries(session).reduce((latest, receiver) => Math.max(latest, Number(receiver.lastSeenAt || 0)), Number(session.helperSeenAt || 0));
}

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

export class JoinDirectory extends DurableObject {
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
}

export class TriviaSession extends DurableObject {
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

      const session = {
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

      await this.saveSession(session);
      return json(201, sessionSummary(session));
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
}

async function asset(request, env, path) {
  const url = new URL(request.url);
  url.pathname = path;
  return env.ASSETS.fetch(new Request(url, request));
}

function sessionStub(env, id) {
  return env.SESSIONS.get(env.SESSIONS.idFromName(id));
}

function directoryStub(env) {
  return env.JOIN_DIRECTORY.get(env.JOIN_DIRECTORY.idFromName("trivia-remote-join-directory"));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === "/" || url.pathname === "/remote" || url.pathname === "/remote.html") {
      return asset(request, env, "/remote.html");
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
      const id = makeId();
      const pin = makePin();
      const joinCode = makeJoinCode();
      const sessionResponse = await sessionStub(env, id).fetch("https://session/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...body, id, pin, joinCode })
      });
      if (sessionResponse.ok) {
        await directoryStub(env).fetch("https://directory/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            joinCode,
            relayUrl: url.origin,
            sessionId: id,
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
