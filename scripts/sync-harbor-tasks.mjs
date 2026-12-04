// Harbor uploads only a task's own tests/ folder, so each task carries a copy of the shared verifier.
// This copies agent/evals/_lib/verify.mjs into every task. With --check it changes nothing and fails on a stale copy.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const evals = new URL("../agent/evals/", import.meta.url);
const source = readFileSync(new URL("_lib/verify.mjs", evals), "utf8");
const check = process.argv.includes("--check");

const stale = [];
for (const entry of readdirSync(evals, { withFileTypes: true })) {
  if (!entry.isDirectory() || !existsSync(new URL(`${entry.name}/tests/spec.json`, evals))) continue;
  const copy = new URL(`${entry.name}/tests/verify.mjs`, evals);
  if (existsSync(copy) && readFileSync(copy, "utf8") === source) continue;
  stale.push(entry.name);
  if (!check) writeFileSync(copy, source);
}

if (check && stale.length > 0) {
  console.error(`Stale verifier in: ${stale.join(", ")}. Run node scripts/sync-harbor-tasks.mjs.`);
  process.exit(1);
}
console.log(stale.length > 0 ? `Updated the verifier in: ${stale.join(", ")}` : "Every task has the current verifier.");
