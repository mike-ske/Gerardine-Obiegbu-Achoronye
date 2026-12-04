import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const backend = resolve(root, "backend");
if (!existsSync(resolve(backend, ".env"))) {
  console.error("backend/.env is missing. Configure the Laravel backend before starting the full local app.");
  process.exit(1);
}

const processes = [];
let stopping = false;

function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) child.kill("SIGTERM");
  process.exitCode = code;
}

function start(label, command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: "inherit", env: process.env });
  processes.push(child);
  child.on("error", (error) => {
    console.error(`${label} could not start: ${error.message}`);
    stopAll(1);
  });
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`${label} stopped${code === 0 ? "." : ` with exit code ${code ?? "unknown"}.`}`);
      stopAll(code || 1);
    }
  });
  return child;
}

start("Laravel API", "php", ["artisan", "serve", "--host=127.0.0.1", "--port=8000"], backend);
start("Next.js", process.execPath, [resolve(root, "node_modules/next/dist/bin/next"), "dev"], root);

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
