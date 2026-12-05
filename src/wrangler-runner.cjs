const path = require("node:path");
const Module = require("node:module");

const args = process.argv.slice(2);
const cliPath = path.join(__dirname, "..", "node_modules", "wrangler", "wrangler-dist", "cli.js");

// Wrangler's argument parser treats Electron differently from Node. When the
// packaged app runs with ELECTRON_RUN_AS_NODE, keep only the user arguments.
process.argv = process.versions.electron ? [process.argv[0], ...args] : [process.argv[0], cliPath, ...args];

Module._load(cliPath, null, true);
