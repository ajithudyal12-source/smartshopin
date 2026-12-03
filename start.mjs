import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.join(rootDir, "server");
const clientDir = path.join(rootDir, "client");

function startNodeScript(name, cwd, scriptRelativePath, args = []) {
  const child = spawn(process.execPath, [path.join(cwd, scriptRelativePath), ...args], {
    cwd,
    stdio: ["ignore", "inherit", "inherit"],
  });

  child.on("exit", (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

console.log("Starting ShopSmart backend (http://localhost:5000) and frontend (http://localhost:5173)...");
const serverProc = startNodeScript("server", serverDir, "node_modules/tsx/dist/cli.mjs", [
  "watch",
  "src/index.ts",
]);
const clientProc = startNodeScript("client", clientDir, "node_modules/vite/bin/vite.js", [
  "--host",
  "localhost",
  "--port",
  "5173",
]);

function shutdown() {
  serverProc.kill();
  clientProc.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
