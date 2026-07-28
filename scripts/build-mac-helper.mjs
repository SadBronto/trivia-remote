import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const source = join(root, "src", "mac-input-helper.swift");
const output = join(root, "build", "mac-input-helper");

if (os.platform() !== "darwin") {
  console.log("Skipping Mac input helper build on non-macOS.");
  process.exit(0);
}

if (!existsSync(source)) {
  console.error(`Missing Mac input helper source: ${source}`);
  process.exit(1);
}

mkdirSync(dirname(output), { recursive: true });

const result = spawnSync("swiftc", [source, "-framework", "AppKit", "-framework", "ApplicationServices", "-o", output], {
  stdio: "inherit"
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

if (result.status !== 0) {
  process.exit(result.status || 1);
}

chmodSync(output, 0o755);
console.log(`Built ${output}`);
