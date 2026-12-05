import { spawn } from "node:child_process";

const port = 6197;
const relayPort = 6198;
const serverUrl = `http://127.0.0.1:${port}`;
const relayUrl = `http://127.0.0.1:${relayPort}`;

function startProcess(command, args, options = {}) {
  const child = spawn(command, args, {
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
    ...options
  });
  child.output = "";
  child.stdout.on("data", (chunk) => {
    child.output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    child.output += chunk.toString();
  });
  return child;
}

async function waitFor(predicate, label, timeoutMs = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function request(path, options) {
  const response = await fetch(`${serverUrl}${path}`, options);
  if (!response.ok) {
    throw new Error(`${path} returned ${response.status}`);
  }
  return response.json();
}

async function requestFrom(baseUrl, path, options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  if (!response.ok) {
    throw new Error(`${baseUrl}${path} returned ${response.status}`);
  }
  return response.json();
}

const server = startProcess(process.execPath, ["src/server.js"], {
  env: { ...process.env, PORT: String(port), TRIVIA_REMOTE_FORCE_EMBEDDED_HELPER: "1" }
});
const relay = startProcess(process.execPath, ["src/server.js"], {
  env: { ...process.env, PORT: String(relayPort) }
});

try {
  await waitFor(async () => {
    try {
      const response = await fetch(`${serverUrl}/api/network`);
      return response.ok;
    } catch {
      return false;
    }
  }, "server");

  await waitFor(async () => {
    try {
      const response = await fetch(`${relayUrl}/api/network`);
      return response.ok;
    } catch {
      return false;
    }
  }, "relay server");

  const session = await request("/api/sessions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Smoke Test", profile: "keyboard" })
  });

  if (session.profile !== "keyboard") {
    throw new Error(`Expected keyboard profile, got ${session.profile}`);
  }
  if (!/^[A-Z]+-[A-Z]+-\d{6}$/.test(session.joinCode || "")) {
    throw new Error(`Expected a readable secure join code, got ${session.joinCode}`);
  }

  const joinLookup = await request(`/api/join-codes/${encodeURIComponent(session.joinCode)}`);
  if (joinLookup.sessionId !== session.id || joinLookup.pin !== session.pin) {
    throw new Error("Join code lookup did not return the session credentials");
  }

  const relayHealth = await request("/api/relay-test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ relayUrl: serverUrl })
  });

  if (!relayHealth.ok) {
    throw new Error("Relay health test endpoint did not accept the local server");
  }

  const customSession = await request("/api/sessions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Custom Smoke Test",
      profile: "custom",
      customLayout: {
        name: "Smoke Custom",
        rows: 8,
        cols: 3,
        buttons: [
          { label: "Next", command: "slideNext" },
          { label: "B", command: "key:b" },
          { label: "Mute", command: "mute" },
          { label: "Paste", command: "key:ctrl+v" },
          { label: "F5", command: "key:f5" },
          { label: "Bad", command: "not-allowed" }
        ]
      }
    })
  });

  if (customSession.profile !== "custom") {
    throw new Error(`Expected custom profile, got ${customSession.profile}`);
  }
  if (customSession.customLayout?.rows !== 8 || customSession.customLayout?.cols !== 3) {
    throw new Error("Custom layout dimensions were not stored");
  }
  if (customSession.customLayout.buttons.length !== 24) {
    throw new Error(`Expected 24 custom buttons, got ${customSession.customLayout.buttons.length}`);
  }
  if (customSession.customLayout.buttons.some((button) => button.command === "not-allowed")) {
    throw new Error("Unsupported custom command was stored");
  }
  if (!customSession.customLayout.buttons.some((button) => button.command === "key:f5")) {
    throw new Error("Recorded function key command was not stored");
  }

  const multiSession = await request("/api/sessions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Multi Computer Smoke Test" })
  });

  await request(`/api/sessions/${multiSession.id}/helper-seen?pin=${multiSession.pin}&receiverId=stage&receiverName=Stage`, {
    method: "POST"
  });
  await request(`/api/sessions/${multiSession.id}/helper-seen?pin=${multiSession.pin}&receiverId=bar&receiverName=Bar`, {
    method: "POST"
  });
  await request(`/api/sessions/${multiSession.id}/commands?pin=${multiSession.pin}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "slideNext" })
  });

  const stageQueue = await request(`/api/sessions/${multiSession.id}/helper?pin=${multiSession.pin}&receiverId=stage&receiverName=Stage&after=0`);
  const barQueue = await request(`/api/sessions/${multiSession.id}/helper?pin=${multiSession.pin}&receiverId=bar&receiverName=Bar&after=0`);
  if (stageQueue.commands.length !== 1 || stageQueue.commands[0].command !== "slideNext") {
    throw new Error("Stage receiver did not receive the shared local command");
  }
  if (barQueue.commands.length !== 1 || barQueue.commands[0].command !== "slideNext") {
    throw new Error("Bar receiver did not receive the shared local command");
  }

  const multiStatus = await request(`/api/sessions/${multiSession.id}?pin=${multiSession.pin}`);
  if ((multiStatus.receivers || []).length < 2) {
    throw new Error("Local multi-computer receivers were not reported in session status");
  }

  await request("/api/local-helper/start", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ session: session.id, pin: session.pin, dryRun: true })
  });

  await waitFor(async () => {
    const status = await request("/api/local-helper");
    return status.running && status.embedded;
  }, "helper startup");

  await request(`/api/sessions/${session.id}/commands?pin=${session.pin}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "slideNext" })
  });

  await request(`/api/sessions/${session.id}/commands?pin=${session.pin}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "playPause" })
  });

  await request(`/api/sessions/${session.id}/commands?pin=${session.pin}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "key:ctrl+c" })
  });

  await waitFor(async () => {
    return (
      server.output.includes("[dry-run] slide next") &&
      server.output.includes("[dry-run] play pause") &&
      server.output.includes("[dry-run] key ctrl+c")
    );
  }, "helper command receipt");

  const localKeyRuns = server.output.split("[dry-run] key ctrl+c").length - 1;
  if (localKeyRuns !== 1) {
    throw new Error(`Expected one local key execution, got ${localKeyRuns}`);
  }

  await request("/api/local-helper/stop", { method: "POST" });

  const relaySession = await requestFrom(relayUrl, "/api/sessions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Relay Smoke Test" })
  });

  const relayJoinLookup = await requestFrom(relayUrl, `/api/join-codes/${encodeURIComponent(relaySession.joinCode)}`);
  if (relayJoinLookup.sessionId !== relaySession.id || relayJoinLookup.pin !== relaySession.pin) {
    throw new Error("Relay join code lookup did not return the session credentials");
  }

  await requestFrom(relayUrl, `/api/sessions/${relaySession.id}/helper-seen?pin=${relaySession.pin}&receiverId=relay-a&receiverName=RelayA`, {
    method: "POST"
  });
  await requestFrom(relayUrl, `/api/sessions/${relaySession.id}/helper-seen?pin=${relaySession.pin}&receiverId=relay-b&receiverName=RelayB`, {
    method: "POST"
  });
  await requestFrom(relayUrl, `/api/sessions/${relaySession.id}/commands?pin=${relaySession.pin}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "mute" })
  });
  const relayAQueue = await requestFrom(relayUrl, `/api/sessions/${relaySession.id}/helper?pin=${relaySession.pin}&receiverId=relay-a&receiverName=RelayA&after=0`);
  const relayBQueue = await requestFrom(relayUrl, `/api/sessions/${relaySession.id}/helper?pin=${relaySession.pin}&receiverId=relay-b&receiverName=RelayB&after=0`);
  if (relayAQueue.commands.length !== 1 || relayAQueue.commands[0].command !== "mute") {
    throw new Error("Relay receiver A did not receive the shared command");
  }
  if (relayBQueue.commands.length !== 1 || relayBQueue.commands[0].command !== "mute") {
    throw new Error("Relay receiver B did not receive the shared command");
  }

  await request("/api/local-helper/start", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      session: relaySession.id,
      pin: relaySession.pin,
      serverUrl: relayUrl,
      dryRun: true
    })
  });

  await requestFrom(relayUrl, `/api/sessions/${relaySession.id}/commands?pin=${relaySession.pin}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ command: "slidePrevious" })
  });

  await waitFor(async () => {
    return server.output.includes("[dry-run] slide previous");
  }, "relay helper command receipt");

  const relayRuns = server.output.split("[dry-run] slide previous").length - 1;
  if (relayRuns !== 1) {
    throw new Error(`Expected one relay slide execution, got ${relayRuns}`);
  }

  await request("/api/local-helper/stop", { method: "POST" });

  console.log("Smoke test passed.");
} finally {
  server.kill();
  relay.kill();
}
