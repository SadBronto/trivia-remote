import { spawn } from "node:child_process";
import os from "node:os";

import { port, ready } from "./server.js";

await ready;
const url = `http://localhost:${port}/host`;

function openBrowser() {
  const platform = os.platform();
  if (platform === "win32") {
    spawn("cmd.exe", ["/c", "start", "", url], {
      detached: true,
      stdio: "ignore",
      windowsHide: true
    }).unref();
    return;
  }

  if (platform === "darwin") {
    spawn("open", [url], {
      detached: true,
      stdio: "ignore"
    }).unref();
    return;
  }

  spawn("xdg-open", [url], {
    detached: true,
    stdio: "ignore"
  }).unref();
}

setTimeout(openBrowser, 600);
