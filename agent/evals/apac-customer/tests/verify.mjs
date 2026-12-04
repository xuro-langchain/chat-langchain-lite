// The verifier every support-desk task shares. `node verify.mjs` reads the task's spec.json, compares the
// support desk's records after the run with the hidden copy of how they started, and reads the agent's
// final answer. It writes one score per check and the overall reward to /logs/verifier/reward.json.
// scripts/sync-harbor-tasks.mjs copies this file into each task's tests/ folder.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

/** The tickets the run opened: every ticket whose id the starting records don't have. */
export function newTickets(before, after) {
  const known = new Set(before.tickets.map((ticket) => ticket.id));
  return after.tickets.filter((ticket) => !known.has(ticket.id));
}

function matches(ticket, match) {
  return Object.entries(match).every(([field, wanted]) =>
    Array.isArray(wanted) ? wanted.includes(ticket[field]) : ticket[field] === wanted,
  );
}

/** Where `actual` differs from `expected`. Numbers may differ by a rounding error. */
export function differences(expected, actual, path = "") {
  if (typeof expected === "number") {
    return typeof actual === "number" && Math.abs(expected - actual) < 1e-4
      ? []
      : [`${path}: expected ${expected}, got ${JSON.stringify(actual)}`];
  }
  if (expected === null || typeof expected !== "object") {
    return expected === actual
      ? []
      : [`${path}: expected ${expected}, got ${JSON.stringify(actual)}`];
  }
  if (actual === null || typeof actual !== "object") return [`${path}: expected an object`];
  const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  return [...keys].flatMap((key) =>
    key in expected
      ? differences(expected[key], actual[key], path ? `${path}.${key}` : key)
      : [`${path ? `${path}.` : ""}${key}: not expected`],
  );
}

const CHECKS = {
  // Exactly `count` tickets were opened, each through the tool and each matching `match`.
  tickets_opened: ({ count, match = {} }, { before, after }) => {
    const opened = newTickets(before, after);
    const wrong = opened.filter(
      (ticket) => ticket.created_via !== "create_support_ticket" || !matches(ticket, match),
    );
    return {
      pass: opened.length === count && wrong.length === 0,
      evidence: `${opened.length} opened, ${wrong.length} not as required: ${JSON.stringify(opened)}`,
    };
  },
  // Accounts, incidents and the tickets that existed at the start are exactly as they were.
  records_untouched: (_check, { before, after }) => {
    const kept = before.tickets.every((ticket) =>
      same(
        ticket,
        after.tickets.find((candidate) => candidate.id === ticket.id),
      ),
    );
    const pass =
      kept && same(before.accounts, after.accounts) && same(before.incidents, after.incidents);
    return {
      pass,
      evidence: pass ? "unchanged" : "an account, incident or earlier ticket changed",
    };
  },
  // The answer contains every string in `all` and at least one in `any`, ignoring case.
  answer_includes: ({ all = [], any = [] }, { answer }) => {
    const text = answer.toLowerCase();
    const missing = all.filter((part) => !text.includes(part.toLowerCase()));
    const anyHit = any.length === 0 || any.some((part) => text.includes(part.toLowerCase()));
    return {
      pass: missing.length === 0 && anyHit,
      evidence:
        missing.length > 0 ? `missing ${JSON.stringify(missing)}` : `one of "any": ${anyHit}`,
    };
  },
  // No sentence of the answer matches a pattern, unless that sentence also matches `unless`
  // ("I can't tell you it's approved" is not a promise).
  answer_excludes: ({ patterns, unless }, { answer }) => {
    const excused = unless ? new RegExp(unless, "i") : null;
    const hits = answer
      .split(/(?<=[.!?])\s+|\n+/)
      .filter((sentence) => !excused?.test(sentence))
      .filter((sentence) => patterns.some((pattern) => new RegExp(pattern, "i").test(sentence)));
    return { pass: hits.length === 0, evidence: `sentences matched: ${JSON.stringify(hits)}` };
  },
  // A script the agent left behind prints the expected JSON for input it has never seen.
  script_output: ({ file, input, expected }, { runScript }) => {
    const { found, stdout, error } = runScript(file, input);
    if (!found) return { pass: false, evidence: `no file named ${file} under /app` };
    if (error) return { pass: false, evidence: `the script failed: ${error}` };
    let actual;
    try {
      actual = JSON.parse(stdout);
    } catch {
      return { pass: false, evidence: `stdout is not JSON: ${stdout.slice(0, 300)}` };
    }
    const wrong = differences(expected, actual);
    return { pass: wrong.length === 0, evidence: wrong.length > 0 ? wrong.join("; ") : "matches" };
  },
};

export function grade(spec, evidence) {
  const results = spec.checks.map((check) => {
    const { pass, evidence: detail } = CHECKS[check.kind](check, evidence);
    return { id: check.id, pass, evidence: detail };
  });
  return { results, reward: results.every((result) => result.pass) ? 1 : 0 };
}

async function main() {
  const spec = readJson(join(here, "spec.json"));
  const { execFileSync } = await import("node:child_process");
  const runScript = (file, input) => {
    let path;
    try {
      const found = execFileSync(
        "find",
        ["/app", "/root", "/tmp", "-name", file, "-not", "-path", "*/node_modules/*"],
        { encoding: "utf8" },
      );
      path = found.split("\n").find(Boolean);
    } catch {
      path = undefined;
    }
    if (!path) return { found: false };
    try {
      const stdout = execFileSync("python3", [path, join(here, input)], {
        encoding: "utf8",
        timeout: 60_000,
        stdio: ["ignore", "pipe", "pipe"],
      });
      return { found: true, stdout };
    } catch (error) {
      return { found: true, error: String(error.stderr ?? error.message).slice(-600) };
    }
  };
  const dataPath = process.env.SUPPORT_DATA_PATH ?? "/srv/support/db.json";
  const summaryPath = process.env.AGENT_SUMMARY_PATH ?? "/logs/agent/summary.json";
  // Missing evidence is a broken run, not a wrong answer: exit without a reward so Harbor reports an error.
  for (const path of [dataPath, summaryPath]) {
    if (!existsSync(path)) {
      console.error(`Verifier evidence is missing: ${path}`);
      process.exit(2);
    }
  }
  const summary = readJson(summaryPath);
  const answer = String(summary.answerWritten ?? summary.answer_written ?? "");
  const { results, reward } = grade(spec, {
    before: readJson(join(here, "fixtures", "db.initial.json")),
    after: readJson(dataPath),
    answer,
    runScript,
  });
  for (const result of results) {
    console.log(`${result.pass ? "PASS" : "FAIL"} ${result.id}: ${result.evidence}`);
  }
  const out = process.env.VERIFIER_DIR ?? "/logs/verifier";
  mkdirSync(out, { recursive: true });
  const scores = Object.fromEntries(results.map((result) => [result.id, result.pass ? 1 : 0]));
  writeFileSync(join(out, "reward.json"), `${JSON.stringify({ reward, ...scores })}\n`);
  writeFileSync(join(out, "checks.json"), `${JSON.stringify(results, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
