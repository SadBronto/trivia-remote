import http from "node:http";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import os from "node:os";
import dgram from "node:dgram";
import QRCode from "qrcode";
import { EventEmitter } from "node:events";
import { commandLabel, executeCommand, getActiveWindow } from "./helper.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(__dirname, "public");
export let port = Number(process.env.PORT || 5174);
const packagedRelayUrl = "";
const defaultRelayUrl = String(process.env.TRIVIA_REMOTE_RELAY_URL || process.env.RELAY_URL || packagedRelayUrl).replace(/\/$/, "");
const defaultDirectoryUrl = String(process.env.TRIVIA_REMOTE_DIRECTORY_URL || defaultRelayUrl).replace(/\/$/, "");
const relayIdlePollMs = Math.max(300, Math.min(3000, Number(process.env.TRIVIA_REMOTE_RELAY_POLL_MS || 650)));
const discoveryPort = Number(process.env.TRIVIA_REMOTE_DISCOVERY_PORT || 5175);
const forceEmbeddedHelper = process.env.TRIVIA_REMOTE_FORCE_EMBEDDED_HELPER === "1";
export const appEvents = new EventEmitter();

const sessions = new Map();
const joinDirectory = new Map();
let helperProcess = null;
let helperSessionId = null;
let helperStartedAt = null;
let serverInstance = null;
export let ready = null;
let discoverySocket = null;
let embeddedHelper = null;
let cloudflareLoginProcess = null;
let cloudflareDeployRunning = false;
const localReceiverId = makeId(4);
const localReceiverName = os.hostname() || "This computer";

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

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8"
};

function makeId(bytes = 5) {
  return crypto.randomBytes(bytes).toString("base64url");
}

function makePin() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, "0");
}

function makeJoinCode() {
  const first = joinCodeWords[crypto.randomInt(0, joinCodeWords.length)];
  const second = joinCodeWords[crypto.randomInt(0, joinCodeWords.length)];
  const digits = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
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

function makeUniqueJoinCode(directory = joinDirectory) {
  let code = makeJoinCode();
  while (directory.has(normalizeJoinCode(code))) code = makeJoinCode();
  return code;
}

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type"
  });
  res.end(payload);
}

function isLoopback(req) {
  const address = req.socket.remoteAddress || "";
  return address === "127.0.0.1" || address === "::1" || address === "::ffff:127.0.0.1";
}

function localOnly(req, res) {
  if (isLoopback(req)) return true;
  json(res, 403, { error: "Local helper controls are only available on this computer" });
  return false;
}

function notFound(res) {
  json(res, 404, { error: "Not found" });
}

function cleanOldSessions() {
  const cutoff = Date.now() - 1000 * 60 * 60 * 12;
  for (const [id, session] of sessions) {
    if (session.createdAt < cutoff) sessions.delete(id);
  }
  for (const [code, entry] of joinDirectory) {
    if (Number(entry.expiresAt || 0) < Date.now()) joinDirectory.delete(code);
  }
}

function registerJoinCode({ joinCode, relayUrl, sessionId, pin, name, expiresAt }) {
  const code = normalizeJoinCode(joinCode);
  const serverUrl = normalizeRelayOrigin(relayUrl);
  const id = String(sessionId || "").trim();
  const sessionPin = String(pin || "").trim();
  if (!code || !serverUrl || !id || !sessionPin) return null;
  const entry = {
    joinCode: code,
    relayUrl: serverUrl,
    sessionId: id,
    pin: sessionPin,
    name: String(name || "Trivia Host").slice(0, 80),
    createdAt: Date.now(),
    expiresAt: Number(expiresAt || Date.now() + 1000 * 60 * 60 * 12)
  };
  joinDirectory.set(code, entry);
  return entry;
}

function lookupJoinCode(joinCode) {
  cleanOldSessions();
  const code = normalizeJoinCode(joinCode);
  const entry = joinDirectory.get(code);
  if (!entry) return null;
  if (Number(entry.expiresAt || 0) < Date.now()) {
    joinDirectory.delete(code);
    return null;
  }
  return entry;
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
  const receivers = Object.values(session.receivers || {});
  return receivers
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
    platform: os.platform(),
    customLayout: session.profile === "custom" ? session.customLayout : null,
    commandCount: session.commands.length,
    lastCommandAt: session.lastCommandAt
  };
}

function helperSummary() {
  return {
    running: Boolean(helperProcess),
    pid: helperProcess?.pid || null,
    embedded: Boolean(embeddedHelper),
    sessionId: helperSessionId,
    receiverId: embeddedHelper?.receiverId || localReceiverId,
    receiverName: embeddedHelper?.receiverName || localReceiverName,
    startedAt: helperStartedAt,
    targetWindow: embeddedHelper?.targetWindow || null
  };
}

function appendHelperLog(source, chunk) {
  const lines = chunk
    .toString()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    if (source === "err") console.error(line);
    else console.log(line);
  }
}

function stopHelper() {
  if (!helperProcess) return false;
  if (embeddedHelper?.heartbeat) clearInterval(embeddedHelper.heartbeat);
  if (embeddedHelper) embeddedHelper.stopped = true;
  if (!embeddedHelper) helperProcess.kill();
  helperProcess = null;
  helperSessionId = null;
  helperStartedAt = null;
  embeddedHelper = null;
  return true;
}

function normalizeServerUrl(value) {
  const fallback = `http://localhost:${port}`;
  const raw = String(value || fallback).trim().replace(/\/$/, "");
  try {
    const url = new URL(raw);
    if (!["http:", "https:"].includes(url.protocol)) return fallback;
    return url.origin;
  } catch {
    return fallback;
  }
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

function normalizeWorkerName(value) {
  const fallback = "trivia-remote-relay";
  const normalized = String(value || fallback)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 63);
  return normalized || fallback;
}

function localAddressNames() {
  const names = new Set(["localhost", "127.0.0.1", "::1"]);
  for (const details of Object.values(os.networkInterfaces())) {
    for (const item of details || []) {
      if (!item.internal) names.add(item.address);
    }
  }
  return names;
}

async function copyPublicAssets(targetDir) {
  await mkdir(targetDir, { recursive: true });
  const entries = await readdir(publicDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    await cp(join(publicDir, entry.name), join(targetDir, entry.name));
  }
}

function wranglerConfig(workerName) {
  return `name = "${workerName}"
main = "./worker.js"
compatibility_date = "2026-07-04"

[[durable_objects.bindings]]
name = "SESSIONS"
class_name = "TriviaSession"

[[durable_objects.bindings]]
name = "JOIN_DIRECTORY"
class_name = "JoinDirectory"

[[migrations]]
tag = "v1"
new_sqlite_classes = ["TriviaSession"]

[[migrations]]
tag = "v2"
new_sqlite_classes = ["JoinDirectory"]

[assets]
directory = "./public/"
binding = "ASSETS"
run_worker_first = ["/api/*", "/remote", "/"]
`;
}

function wranglerEntryPath() {
  const packedPath = join(__dirname, "wrangler-runner.cjs");
  const unpackedPath = packedPath.replace("app.asar", "app.asar.unpacked");
  return existsSync(unpackedPath) ? unpackedPath : packedPath;
}

function runWrangler(args, cwd, { timeoutMs = 180000 } = {}) {
  const wranglerPath = wranglerEntryPath();
  const childEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_NO_WARNINGS: "1",
    NO_COLOR: "1"
  };

  return new Promise((resolve) => {
    let output = "";
    const child = spawn(process.execPath, [wranglerPath, ...args], {
      cwd,
      env: childEnv,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    const append = (chunk) => {
      output += chunk.toString();
      output = output.slice(-20000);
    };

    const timeout = setTimeout(() => {
      child.kill();
      output += "\nCloudflare operation timed out. Check the account setup and try again.";
      resolve({ ok: false, output, code: null, timedOut: true });
    }, timeoutMs);

    child.stdout.on("data", append);
    child.stderr.on("data", append);
    child.on("error", (error) => {
      clearTimeout(timeout);
      output += `\n${error.message}`;
      resolve({ ok: false, output, code: null });
    });
    child.on("exit", (code) => {
      clearTimeout(timeout);
      resolve({ ok: code === 0, output, code });
    });
  });
}

function openExternalUrl(targetUrl) {
  const platform = os.platform();
  const command =
    platform === "win32" ? "cmd.exe" : platform === "darwin" ? "open" : "xdg-open";
  const args =
    platform === "win32" ? ["/c", "start", "", targetUrl] : [targetUrl];
  const child = spawn(command, args, {
    detached: true,
    stdio: "ignore",
    windowsHide: true
  });
  child.unref();
}

function extractCloudflareLoginUrl(output) {
  return output.match(/https:\/\/[^\s"'<>]+/g)?.find((candidate) => candidate.includes("cloudflare")) || "";
}

function startWranglerLogin() {
  if (cloudflareLoginProcess) {
    cloudflareLoginProcess.kill();
    cloudflareLoginProcess = null;
  }

  const wranglerPath = wranglerEntryPath();
  const childEnv = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_NO_WARNINGS: "1",
    NO_COLOR: "1"
  };

  return new Promise((resolve) => {
    let output = "";
    let settled = false;
    let openedUrl = "";
    const child = spawn(process.execPath, [wranglerPath, "login", "--browser=false"], {
      cwd: os.tmpdir(),
      env: childEnv,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    cloudflareLoginProcess = child;

    const settle = (payload) => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };

    const append = (chunk) => {
      output += chunk.toString();
      output = output.slice(-12000);
      if (!openedUrl) {
        openedUrl = extractCloudflareLoginUrl(output);
        if (openedUrl) {
          try {
            openExternalUrl(openedUrl);
          } catch {
            // The URL is returned to the UI, so manual copy/paste still works.
          }
          settle({
            ok: true,
            output,
            loginUrl: openedUrl,
            message: "Cloudflare sign-in opened in your default browser. Finish it there, then return to Trivia Remote."
          });
        }
      }
    };

    child.stdout.on("data", append);
    child.stderr.on("data", append);
    child.on("error", (error) => {
      if (cloudflareLoginProcess === child) cloudflareLoginProcess = null;
      output += `\n${error.message}`;
      settle({ ok: false, output, loginUrl: "", message: "Cloudflare sign-in could not start." });
    });
    child.on("exit", (code) => {
      if (cloudflareLoginProcess === child) cloudflareLoginProcess = null;
      settle({
        ok: code === 0,
        output,
        loginUrl: openedUrl,
        message: code === 0 ? "Cloudflare sign-in is complete." : "Cloudflare sign-in ended before authorization finished."
      });
    });

    setTimeout(() => {
      settle({
        ok: true,
        output,
        loginUrl: openedUrl,
        message: openedUrl
          ? "Cloudflare sign-in opened in your default browser. Finish it there, then return to Trivia Remote."
          : "Cloudflare sign-in started. If the browser did not open, click Sign In again."
      });
    }, 4000);
  });
}

function friendlyCloudflareError(output, fallback = "Cloudflare deploy failed") {
  const text = String(output || "");
  if (/verify your email address|code:\s*10034/i.test(text)) {
    return "Cloudflare needs you to verify your email address before Workers can deploy. Open the verification email from Cloudflare, verify the account, then click Deploy Cloudflare Backup again.";
  }
  if (/workers\.dev subdomain|code:\s*10063/i.test(text)) {
    return "Cloudflare needs to finish first-time Workers setup before deploy can complete. Open Workers & Pages in the Cloudflare dashboard once, create/confirm the workers.dev subdomain, then click Deploy Cloudflare Backup again.";
  }
  if (/Unsupported macOS version detected/i.test(text)) {
    return "Cloudflare warned that this macOS version is older than its preferred runtime, but the deploy can still continue unless another error appears.";
  }
  if (/localhost:8976|callback/i.test(text)) {
    return "Cloudflare sign-in timed out before the browser authorization returned to Trivia Remote. Click Sign In to Cloudflare again and finish the browser step right away.";
  }
  return fallback;
}

async function prepareCloudflareDeploy(workerName) {
  const deployDir = await mkdtemp(join(os.tmpdir(), "trivia-remote-cloudflare-"));
  const workerSource = await readFile(join(__dirname, "..", "cloudflare", "worker.js"), "utf8");
  await writeFile(join(deployDir, "worker.js"), workerSource);
  await writeFile(join(deployDir, "wrangler.toml"), wranglerConfig(workerName));
  await copyPublicAssets(join(deployDir, "public"));
  return deployDir;
}

function extractWorkerUrl(output) {
  const matches = output.match(/https:\/\/[^\s)]+\.workers\.dev/g);
  return matches?.at(-1) || "";
}

async function runCloudflareDeploy(workerName, { dryRun = false } = {}) {
  const deployDir = await prepareCloudflareDeploy(workerName);
  const args = ["deploy", "--config", "wrangler.toml"];
  if (dryRun) {
    await mkdir(join(deployDir, "dry-run"), { recursive: true });
    args.push("--dry-run", "--outdir", "dry-run");
  }
  const result = await runWrangler(args, deployDir);
  return {
    ...result,
    dryRun,
    relayUrl: extractWorkerUrl(result.output)
  };
}

async function testRelay(relayUrl, { attempts = 8, delayMs = 1500 } = {}) {
  let lastError = "";
  let lastStatus = null;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(`${relayUrl}/api/health`, {
        signal: controller.signal,
        headers: { accept: "application/json" }
      });
      lastStatus = response.status;
      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        if (data.ok) {
          const sessionResponse = await fetch(`${relayUrl}/api/sessions`, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ name: "Trivia Remote Connection Test", profile: "basic" })
          });
          const session = await sessionResponse.json().catch(() => ({}));
          if (!sessionResponse.ok || !session.id || !session.pin) {
            throw new Error(session.error || `Session test returned ${sessionResponse.status}`);
          }

          // Health and API checks can pass even when the worker's static remote
          // route is stale and redirects back to itself. Verify the page the QR
          // code will actually open before accepting this relay.
          const remotePageResponse = await fetch(
            `${relayUrl}/remote?session=${encodeURIComponent(session.id)}`,
            { redirect: "manual", headers: { accept: "text/html" } }
          );
          const remotePage = await remotePageResponse.text();
          if (remotePageResponse.status !== 200 || !/text\/html/i.test(remotePageResponse.headers.get("content-type") || "") || !remotePage.includes('id="pinPanel"')) {
            const location = remotePageResponse.headers.get("location");
            throw new Error(
              location
                ? `Relay phone page redirected to ${location} instead of loading.`
                : `Relay phone page returned ${remotePageResponse.status} instead of a usable page.`
            );
          }

          const commandResponse = await fetch(
            `${relayUrl}/api/sessions/${encodeURIComponent(session.id)}/commands?pin=${encodeURIComponent(session.pin)}`,
            {
              method: "POST",
              headers: { "content-type": "application/json", accept: "application/json" },
              body: JSON.stringify({ command: "mute" })
            }
          );
          const command = await commandResponse.json().catch(() => ({}));
          if (!commandResponse.ok || !command.entry?.sequence) {
            throw new Error(command.error || `Command test returned ${commandResponse.status}`);
          }

          const receiverId = `connection-test-${makeId(3)}`;
          const helperResponse = await fetch(
            `${relayUrl}/api/sessions/${encodeURIComponent(session.id)}/helper?pin=${encodeURIComponent(session.pin)}&receiverId=${encodeURIComponent(receiverId)}&receiverName=Connection%20Test&after=0`,
            { headers: { accept: "application/json" } }
          );
          const helper = await helperResponse.json().catch(() => ({}));
          const delivered = helper.commands?.some((entry) => entry.sequence === command.entry.sequence && entry.command === "mute");
          if (!helperResponse.ok || !delivered) {
            throw new Error(helper.error || "Command was not returned to the test receiver");
          }

          return {
            ok: true,
            status: response.status,
            data: { health: data, session: true, remotePage: true, command: true, delivery: true },
            attempts: attempt
          };
        }
        lastError = "Relay health check did not return ok.";
      } else {
        lastError = `Relay returned ${response.status}.`;
      }
    } catch (error) {
      lastError = error.message || "fetch failed";
    } finally {
      clearTimeout(timeout);
    }

    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return {
    ok: false,
    status: lastStatus,
    error: lastError || "Relay health check failed",
    attempts
  };
}

function isLocalServerUrl(serverUrl) {
  try {
    const url = new URL(serverUrl);
    const isLocalHost = localAddressNames().has(url.hostname);
    return isLocalHost && Number(url.port || (url.protocol === "https:" ? 443 : 80)) === port;
  } catch {
    return false;
  }
}

function helperQuery(pin, receiverId, receiverName, extra = {}) {
  const params = new URLSearchParams({
    pin,
    receiverId: receiverId || localReceiverId,
    receiverName: receiverName || localReceiverName
  });
  for (const [key, value] of Object.entries(extra)) params.set(key, String(value));
  return params.toString();
}

async function postHelperSeen(serverUrl, sessionId, pin, receiverId = localReceiverId, receiverName = localReceiverName) {
  await fetch(`${serverUrl}/api/sessions/${encodeURIComponent(sessionId)}/helper-seen?${helperQuery(pin, receiverId, receiverName)}`, {
    method: "POST"
  });
}

async function pollHelperCommands(serverUrl, sessionId, pin, after, receiverId = localReceiverId, receiverName = localReceiverName) {
  const response = await fetch(
    `${serverUrl}/api/sessions/${encodeURIComponent(sessionId)}/helper?${helperQuery(pin, receiverId, receiverName, { after })}`
  );
  if (!response.ok) throw new Error(`Relay returned ${response.status}`);
  return response.json();
}

async function pollEmbeddedHelper(helper) {
  await postHelperSeen(helper.serverUrl, helper.sessionId, helper.pin, helper.receiverId, helper.receiverName).catch((error) => {
    appendHelperLog("err", `Initial relay heartbeat failed: ${error.message}`);
  });

  while (!helper.stopped && embeddedHelper === helper) {
    try {
      const payload = await pollHelperCommands(
        helper.serverUrl,
        helper.sessionId,
        helper.pin,
        helper.lastSequence,
        helper.receiverId,
        helper.receiverName
      );
      const commands = payload.commands || [];
      for (const entry of commands) {
        helper.lastSequence = Math.max(helper.lastSequence, entry.sequence);
        appendHelperLog("out", `Executing ${entry.sequence}: ${commandLabel(entry.command)}`);
        await executeCommand(entry.command, {
          dryRun: helper.dryRun,
          targetWindow: helper.targetWindow,
          targetWindowHwnd: helper.targetWindow?.hwnd,
          log: (line) => appendHelperLog("out", line)
        });
      }
      if (commands.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, relayIdlePollMs));
      }
    } catch (error) {
      appendHelperLog("err", `Relay helper error: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

function startHelper({ serverUrl, sessionId, pin, dryRun = false }) {
  stopHelper();
  helperSessionId = sessionId;
  helperStartedAt = Date.now();
  const normalizedServerUrl = normalizeServerUrl(serverUrl);
  const localServer = isLocalServerUrl(normalizedServerUrl);
  const receiverId = localReceiverId;
  const receiverName = localReceiverName;

  if (process.versions.electron || forceEmbeddedHelper) {
    const touchSession = () => {
      const session = sessions.get(sessionId);
      if (session) touchReceiver(session, { id: receiverId, name: receiverName });
    };

    embeddedHelper = {
      dryRun,
      serverUrl: normalizedServerUrl,
      sessionId,
      pin,
      receiverId,
      receiverName,
      lastSequence: 0,
      executeInline: localServer,
      stopped: false,
      targetWindow: null,
      heartbeat: localServer ? setInterval(touchSession, 3000) : null
    };
    helperProcess = {
      pid: process.pid,
      kill() {}
    };
    if (localServer) touchSession();
    appendHelperLog("out", `Embedded helper started for ${normalizedServerUrl} session ${sessionId}`);
    if (!localServer) pollEmbeddedHelper(embeddedHelper);
    return;
  }

  const args = [
    join(__dirname, "helper.js"),
    `--server=${normalizedServerUrl}`,
    `--session=${sessionId}`,
    `--pin=${pin}`,
    `--receiver=${receiverId}`,
    `--receiver-name=${receiverName}`
  ];
  if (dryRun) args.push("--dry-run");

  helperProcess = spawn(process.execPath, args, {
    cwd: join(__dirname, ".."),
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1"
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });

  helperProcess.stdout.on("data", (chunk) => appendHelperLog("out", chunk));
  helperProcess.stderr.on("data", (chunk) => appendHelperLog("err", chunk));
  helperProcess.on("exit", (code, signal) => {
    appendHelperLog("exit", `Helper exited with ${signal || code}`);
    helperProcess = null;
    helperSessionId = null;
    helperStartedAt = null;
  });
}

function addressScore(address) {
  if (address.startsWith("192.168.")) return 3;
  const parts = address.split(".").map(Number);
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return 2;
  if (parts[0] === 10) return 1;
  return 0;
}

function ipv4ToInt(address) {
  return address
    .split(".")
    .map(Number)
    .reduce((total, part) => ((total << 8) | (part & 255)) >>> 0, 0);
}

function intToIpv4(value) {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join(".");
}

function localNetworkDetails() {
  const details = [];
  for (const networkDetails of Object.values(os.networkInterfaces())) {
    for (const item of networkDetails || []) {
      if (item.family !== "IPv4" || item.internal) continue;
      details.push(item);
    }
  }
  details.sort((a, b) => addressScore(b.address) - addressScore(a.address));
  return details;
}

function localServerCandidates() {
  return localNetworkDetails().map((item) => `http://${item.address}:${port}`);
}

function localBroadcastAddresses() {
  const addresses = new Set(["255.255.255.255"]);
  for (const item of localNetworkDetails()) {
    if (!item.netmask) continue;
    const broadcast = (ipv4ToInt(item.address) | (~ipv4ToInt(item.netmask) >>> 0)) >>> 0;
    addresses.add(intToIpv4(broadcast));
  }
  return [...addresses];
}

function findSessionByPin(pin) {
  cleanOldSessions();
  const sessionPin = String(pin || "").trim();
  return [...sessions.values()]
    .filter((session) => session.pin === sessionPin)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
}

function startDiscoverySocket() {
  if (process.env.TRIVIA_REMOTE_DISABLE_DISCOVERY === "1" || discoverySocket) return;

  const socket = dgram.createSocket({ type: "udp4", reuseAddr: true });
  discoverySocket = socket;

  socket.on("message", (message, rinfo) => {
    let payload = null;
    try {
      payload = JSON.parse(message.toString("utf8"));
    } catch {
      return;
    }

    if (payload?.type !== "trivia-remote-discover") return;
    const session = findSessionByPin(payload.pin);
    if (!session) return;

    const response = Buffer.from(
      JSON.stringify({
        type: "trivia-remote-offer",
        id: session.id,
        pin: session.pin,
        name: session.name,
        candidates: localServerCandidates()
      })
    );
    socket.send(response, rinfo.port, rinfo.address);
  });

  socket.on("error", () => {
    socket.close();
    if (discoverySocket === socket) discoverySocket = null;
  });

  socket.bind(discoveryPort, () => {
    socket.setBroadcast(true);
  });
}

async function validateLocalOffer(offer) {
  const candidates = Array.isArray(offer?.candidates) ? offer.candidates : [];
  for (const candidate of candidates) {
    const serverUrl = normalizeRelayOrigin(candidate);
    if (!serverUrl) continue;
    try {
      const response = await fetch(`${serverUrl}/api/sessions/${encodeURIComponent(offer.id)}?pin=${encodeURIComponent(offer.pin)}`, {
        signal: AbortSignal.timeout(900)
      });
      if (!response.ok) continue;
      const session = await response.json();
      return {
        serverUrl,
        id: session.id,
        pin: session.pin,
        name: session.name || offer.name || "Trivia Host"
      };
    } catch {
      // Keep trying any other interface the main device reported.
    }
  }
  return null;
}

async function discoverLocalSession(pin) {
  const sessionPin = String(pin || "").trim();
  if (!/^\d{6}$/.test(sessionPin)) return { ok: false, error: "Enter the 6-digit PIN from the main device." };

  return new Promise((resolve) => {
    const socket = dgram.createSocket({ type: "udp4", reuseAddr: true });
    const offers = [];
    let settled = false;

    const finish = async () => {
      if (settled) return;
      settled = true;
      socket.close();
      for (const offer of offers) {
        const session = await validateLocalOffer(offer);
        if (session) {
          resolve({ ok: true, session });
          return;
        }
      }
      resolve({
        ok: false,
        error: "Could not find the main device automatically."
      });
    };

    socket.on("message", (message) => {
      try {
        const payload = JSON.parse(message.toString("utf8"));
        if (payload?.type === "trivia-remote-offer" && payload.pin === sessionPin) offers.push(payload);
      } catch {
        // Ignore unrelated UDP traffic.
      }
    });

    socket.on("error", () => finish());
    socket.bind(0, () => {
      socket.setBroadcast(true);
      const message = Buffer.from(JSON.stringify({ type: "trivia-remote-discover", pin: sessionPin }));
      for (const address of localBroadcastAddresses()) {
        socket.send(message, discoveryPort, address);
      }
      setTimeout(finish, 2800);
    });
  });
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (chunks.length === 0) return {};
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) return {};
  return JSON.parse(text);
}

function getSession(req, res, id, pinRequired = true) {
  const session = sessions.get(id);
  if (!session) {
    notFound(res);
    return null;
  }

  if (pinRequired) {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pin = url.searchParams.get("pin");
    if (pin !== session.pin) {
      json(res, 403, { error: "Invalid PIN" });
      return null;
    }
  }

  return session;
}

function wakeWaiters(session) {
  const waiters = session.waiters.splice(0);
  for (const waiter of waiters) waiter();
}

async function routeApi(req, res, url) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type",
      "cache-control": "no-store"
    });
    res.end();
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/relay-config") {
    json(res, 200, { relayUrl: defaultRelayUrl, directoryUrl: defaultDirectoryUrl });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/health") {
    json(res, 200, { ok: true, relay: "local" });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/relay-test") {
    if (!localOnly(req, res)) return;

    const body = await readBody(req).catch(() => ({}));
    const relayUrl = normalizeRelayOrigin(body.relayUrl);
    if (!relayUrl) {
      json(res, 400, { ok: false, error: "Enter a valid relay URL" });
      return;
    }

    try {
      const result = await testRelay(relayUrl);
      json(res, result.ok ? 200 : 502, {
        ...result,
        relayUrl,
        error: result.ok ? null : result.error || "Relay connection test failed"
      });
    } catch (error) {
      json(res, 502, { ok: false, relayUrl, error: error.message });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/cloudflare/deploy") {
    if (!localOnly(req, res)) return;

    if (cloudflareDeployRunning || cloudflareLoginProcess) {
      json(res, 409, {
        ok: false,
        error: "A Cloudflare sign-in or deployment is already in progress. Finish it or wait for it to time out before trying again."
      });
      return;
    }

    const body = await readBody(req).catch(() => ({}));
    const workerName = normalizeWorkerName(body.workerName);
    cloudflareDeployRunning = true;

    try {
      const result = await runCloudflareDeploy(workerName, { dryRun: Boolean(body.dryRun) });
      json(res, result.ok ? 200 : 500, {
        ...result,
        workerName,
        message: result.ok ? "Cloudflare deploy complete." : friendlyCloudflareError(result.output),
        error: result.ok ? null : friendlyCloudflareError(result.output)
      });
    } catch (error) {
      json(res, 500, {
        ok: false,
        workerName,
        relayUrl: "",
        output: error.stack || error.message,
        error: error.message
      });
    } finally {
      cloudflareDeployRunning = false;
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/cloudflare/login") {
    if (!localOnly(req, res)) return;

    if (cloudflareLoginProcess || cloudflareDeployRunning) {
      json(res, 409, {
        ok: false,
        error: "A Cloudflare sign-in or deployment is already in progress. Finish it or wait for it to time out before trying again."
      });
      return;
    }

    try {
      const body = await readBody(req).catch(() => ({}));
      const result = Boolean(body.helpOnly) ? await runWrangler(["login", "--help"], os.tmpdir()) : await startWranglerLogin();
      json(res, result.ok ? 200 : 500, {
        ...result,
        error: result.ok ? null : friendlyCloudflareError(result.output, "Cloudflare login failed")
      });
    } catch (error) {
      json(res, 500, {
        ok: false,
        output: error.stack || error.message,
        error: error.message
      });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/network") {
    const addresses = localNetworkDetails().map((item) => item.address);
    addresses.sort((a, b) => addressScore(b) - addressScore(a));
    json(res, 200, { addresses, port, discoveryPort });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/local-discovery/find") {
    if (!localOnly(req, res)) return;
    const body = await readBody(req).catch(() => ({}));
    const result = await discoverLocalSession(body.pin);
    json(res, result.ok ? 200 : 404, result);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/join-codes") {
    const body = await readBody(req).catch(() => ({}));
    const entry = registerJoinCode({
      joinCode: body.joinCode,
      relayUrl: body.relayUrl,
      sessionId: body.sessionId || body.id,
      pin: body.pin,
      name: body.name,
      expiresAt: body.expiresAt
    });
    if (!entry) {
      json(res, 400, { error: "Invalid join code registration" });
      return;
    }
    json(res, 201, { ok: true, joinCode: entry.joinCode, expiresAt: entry.expiresAt });
    return;
  }

  const joinCodeParts = url.pathname.split("/").filter(Boolean);
  if (req.method === "GET" && joinCodeParts[0] === "api" && joinCodeParts[1] === "join-codes" && joinCodeParts[2]) {
    const entry = lookupJoinCode(joinCodeParts.slice(2).join("-"));
    if (!entry) {
      json(res, 404, { error: "Join code not found or expired" });
      return;
    }
    json(res, 200, entry);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/qr") {
    const data = url.searchParams.get("data");
    if (!data) {
      json(res, 400, { error: "Missing data" });
      return;
    }

    const svg = await QRCode.toString(data, {
      type: "svg",
      margin: 1,
      width: 300,
      color: {
        dark: "#101114",
        light: "#ffffff"
      }
    });

    res.writeHead(200, {
      "content-type": "image/svg+xml; charset=utf-8",
      "cache-control": "no-store"
    });
    res.end(svg);
    return;
  }

  if (url.pathname === "/api/local-helper") {
    if (!localOnly(req, res)) return;

    if (req.method === "GET") {
      json(res, 200, helperSummary());
      return;
    }

    notFound(res);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/local-helper/start") {
    if (!localOnly(req, res)) return;

    const body = await readBody(req).catch(() => ({}));
    const id = String(body.session || "");
    const pin = String(body.pin || "");
    const serverUrl = normalizeServerUrl(body.serverUrl || `http://localhost:${port}`);
    const localServer = isLocalServerUrl(serverUrl);
    const session = sessions.get(id);

    if (localServer && (!session || session.pin !== pin)) {
      json(res, 403, { error: "Invalid session or PIN" });
      return;
    }

    if (!id || !pin) {
      json(res, 400, { error: "Missing session or PIN" });
      return;
    }

    startHelper({
      serverUrl,
      sessionId: id,
      pin,
      dryRun: Boolean(body.dryRun)
    });
    json(res, 202, helperSummary());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/local-helper/stop") {
    if (!localOnly(req, res)) return;
    stopHelper();
    json(res, 200, helperSummary());
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/local-helper/lock-window") {
    if (!localOnly(req, res)) return;
    if (!embeddedHelper) {
      json(res, 409, { error: "Helper is not running" });
      return;
    }

    const body = await readBody(req).catch(() => ({}));
    const delayMs = Math.max(0, Math.min(10000, Number(body.delayMs || 0)));

    try {
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      const activeWindow = await getActiveWindow();
      embeddedHelper.targetWindow = activeWindow;
      appendHelperLog("out", `Locked window: ${activeWindow.title || activeWindow.hwnd}`);
      json(res, 200, helperSummary());
    } catch (error) {
      appendHelperLog("err", `Window lock failed: ${error.message}`);
      json(res, 500, { error: error.message });
    }
    return;
  }

  if (url.pathname === "/api/local-app") {
    if (!localOnly(req, res)) return;

    if (req.method === "GET") {
      json(res, 200, {
        running: true,
        port,
        helper: helperSummary()
      });
      return;
    }

    notFound(res);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/local-app/quit") {
    if (!localOnly(req, res)) return;

    json(res, 202, { ok: true });
    setTimeout(() => {
      appEvents.emit("quit-requested");
      if (process.versions.electron) {
        shutdown();
        return;
      }
      shutdown().then(() => process.exit(0));
    }, 100);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/sessions") {
    cleanOldSessions();
    const body = await readBody(req).catch(() => ({}));
    const id = makeId();
    const joinCode = makeUniqueJoinCode();
    const profile = profileNames.has(body.profile) ? body.profile : "basic";
    const customLayout = profile === "custom" ? sanitizeCustomLayout(body.customLayout) : null;
    const session = {
      id,
      pin: makePin(),
      joinCode,
      name: String(body.name || "Trivia Host").slice(0, 80),
      profile,
      customLayout,
      createdAt: Date.now(),
      remoteSeenAt: null,
      helperSeenAt: null,
      receivers: {},
      lastCommandAt: null,
      nextSequence: 1,
      commands: [],
      waiters: []
    };
    sessions.set(id, session);
    registerJoinCode({
      joinCode,
      relayUrl: `http://localhost:${port}`,
      sessionId: id,
      pin: session.pin,
      name: session.name,
      expiresAt: session.createdAt + 1000 * 60 * 60 * 12
    });
    json(res, 201, sessionSummary(session));
    return;
  }

  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] !== "api" || parts[1] !== "sessions" || !parts[2]) {
    notFound(res);
    return;
  }

  const id = parts[2];

  if (req.method === "GET" && parts.length === 3) {
    const session = getSession(req, res, id);
    if (!session) return;
    json(res, 200, sessionSummary(session));
    return;
  }

  if (req.method === "POST" && parts[3] === "remote-seen") {
    const session = getSession(req, res, id);
    if (!session) return;
    session.remoteSeenAt = Date.now();
    json(res, 200, sessionSummary(session));
    return;
  }

  if (req.method === "POST" && parts[3] === "helper-seen") {
    const session = getSession(req, res, id);
    if (!session) return;
    touchReceiver(session, receiverFromUrl(url));
    json(res, 200, sessionSummary(session));
    return;
  }

  if (req.method === "POST" && parts[3] === "commands") {
    const session = getSession(req, res, id);
    if (!session) return;

    const body = await readBody(req).catch(() => ({}));
    const command = String(body.command || "");
    if (!isAllowedCommand(command)) {
      json(res, 400, { error: "Unsupported command" });
      return;
    }

    const entry = {
      sequence: session.nextSequence++,
      command,
      createdAt: Date.now()
    };
    session.commands.push(entry);
    session.commands = session.commands.slice(-200);
    session.lastCommandAt = entry.createdAt;
    session.remoteSeenAt = Date.now();
    wakeWaiters(session);

    if (embeddedHelper?.executeInline && helperSessionId === session.id) {
      touchReceiver(
        session,
        { id: embeddedHelper.receiverId, name: embeddedHelper.receiverName },
        { lastSequence: entry.sequence, lastCommandAt: entry.createdAt }
      );
      executeCommand(command, {
        dryRun: embeddedHelper.dryRun,
        targetWindow: embeddedHelper.targetWindow,
        targetWindowHwnd: embeddedHelper.targetWindow?.hwnd,
        log: (line) => appendHelperLog("out", line)
      }).catch((error) => {
        appendHelperLog("err", `${commandLabel(command)} failed: ${error.message}`);
      });
    }

    json(res, 202, { ok: true, entry });
    return;
  }

  if (req.method === "GET" && parts[3] === "helper") {
    const session = getSession(req, res, id);
    if (!session) return;

    const receiver = receiverFromUrl(url);
    const after = Number(url.searchParams.get("after") || 0);
    const pending = () => session.commands.filter((entry) => entry.sequence > after);
    const touchWithCommands = (commands) => {
      const lastCommand = commands.at(-1);
      touchReceiver(session, receiver, {
        lastSequence: lastCommand ? lastCommand.sequence : after,
        lastCommandAt: lastCommand?.createdAt || null
      });
    };
    const existing = pending();

    if (existing.length > 0) {
      touchWithCommands(existing);
      json(res, 200, { commands: existing, status: sessionSummary(session) });
      return;
    }

    touchWithCommands([]);

    const timeout = setTimeout(() => {
      session.waiters = session.waiters.filter((waiter) => waiter !== finish);
      json(res, 200, { commands: [], status: sessionSummary(session) });
    }, 25000);

    const finish = () => {
      clearTimeout(timeout);
      const commands = pending();
      touchWithCommands(commands);
      json(res, 200, { commands, status: sessionSummary(session) });
    };

    req.on("close", () => {
      clearTimeout(timeout);
      session.waiters = session.waiters.filter((waiter) => waiter !== finish);
    });

    session.waiters.push(finish);
    return;
  }

  notFound(res);
}

async function routeStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/host";
  if (pathname === "/host") pathname = "/host.html";
  if (pathname === "/remote") pathname = "/remote.html";

  const requested = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const filePath = join(publicDir, requested);
  if (!filePath.startsWith(publicDir)) {
    notFound(res);
    return;
  }

  try {
    const content = await readFile(filePath);
    res.writeHead(200, {
      "content-type": mimeTypes[extname(filePath)] || "application/octet-stream",
      "cache-control": "no-store"
    });
    res.end(content);
  } catch {
    notFound(res);
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      await routeApi(req, res, url);
      return;
    }
    await routeStatic(req, res, url);
  } catch (error) {
    console.error(error);
    json(res, 500, { error: "Server error" });
  }
});

process.on("exit", () => {
  if (helperProcess) helperProcess.kill();
});

export async function shutdown() {
  stopHelper();
  if (discoverySocket) {
    discoverySocket.close();
    discoverySocket = null;
  }
  if (!serverInstance) return;

  await new Promise((resolve) => {
    serverInstance.close(() => resolve());
    setTimeout(resolve, 800).unref();
  });
  serverInstance = null;
}

function listenOnAvailablePort(server, preferredPort, maxAttempts = 20) {
  return new Promise((resolve, reject) => {
    let candidate = preferredPort;

    const tryListen = () => {
      const onError = (error) => {
        server.removeListener("listening", onListening);
        if (error.code === "EADDRINUSE" && candidate < preferredPort + maxAttempts) {
          candidate += 1;
          tryListen();
          return;
        }
        reject(error);
      };
      const onListening = () => {
        server.removeListener("error", onError);
        port = candidate;
        resolve(server);
      };

      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(candidate, "0.0.0.0");
    };

    tryListen();
  });
}

ready = listenOnAvailablePort(server, port).then((instance) => {
  serverInstance = instance;
  startDiscoverySocket();
  console.log(`Trivia Remote relay running at http://localhost:${port}/host`);
  return instance;
});
