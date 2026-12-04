import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  pickScenarios,
  runScenario,
  scenarioFeedback,
  scenarioMetadata,
  sendScenarios,
  type Scenario,
} from "../src/scenarios.ts";
import { fakeApi } from "./fake-api.ts";

/** A fake Api that answers from a table keyed by "METHOD path". */
function createFakeApi(routes: Record<string, () => unknown>) {
  const api = fakeApi((call) => {
    const route = routes[`${call.method} ${call.path}`];
    if (!route) throw new Error(`unexpected ${call.method} ${call.path}`);
    return route();
  });
  return { api, calls: api.calls };
}

const scenarios = JSON.parse(
  readFileSync(new URL("../dataset/scenarios.json", import.meta.url), "utf8"),
) as Scenario[];
const accounts = (
  JSON.parse(
    readFileSync(new URL("../../agent/tools/support/seed.json", import.meta.url), "utf8"),
  ) as { accounts: { company: string; plan: string; region: string; domain: string }[] }
).accounts;

const scenario: Scenario = {
  id: "t-01",
  group: "incident",
  persona: { name: "A B", email: "a@x.example", company: "X", plan: "plus", region: "eu" },
  turns: ["first", "second"],
  feedback: { score: 0, comment: "no" },
};

function agentThatAnswers() {
  let run = 0;
  return createFakeApi({
    "POST /threads": () => ({ thread_id: "thread-1" }),
    "POST /threads/thread-1/runs": () => ({ run_id: `run-${(run += 1)}` }),
    "GET /threads/thread-1/runs/run-1/join": () => ({ messages: [{ type: "ai", content: "a" }] }),
    "GET /threads/thread-1/runs/run-2/join": () => ({ messages: [{ type: "ai", content: "b" }] }),
  });
}

describe("scenarios.json", () => {
  it("gives every scenario a unique id, at least one turn, and a persona that matches an account", () => {
    expect(new Set(scenarios.map((entry) => entry.id)).size).toBe(scenarios.length);
    for (const entry of scenarios) {
      expect(entry.turns.length).toBeGreaterThan(0);
      const account = accounts.find((candidate) => candidate.company === entry.persona.company);
      expect(account, entry.id).toMatchObject({
        plan: entry.persona.plan,
        region: entry.persona.region,
      });
      expect(entry.persona.email.endsWith(`@${account!.domain}`), entry.id).toBe(true);
    }
  });

  it("plants the incident reports with EU customers only", () => {
    const incident = scenarios.filter((entry) => entry.group === "incident");
    expect(incident.length).toBeGreaterThanOrEqual(6);
    expect(new Set(incident.map((entry) => entry.persona.region))).toEqual(new Set(["eu"]));
  });
});

describe("runScenario", () => {
  it("sends every turn on one thread with the customer's plan and region, and never the group", async () => {
    const agent = agentThatAnswers();
    const result = await runScenario(agent.api, scenario, "demo-test");
    expect(result).toMatchObject({ runId: "run-2", threadId: "thread-1" });
    const runs = agent.calls.filter((call) => call.path === "/threads/thread-1/runs");
    expect(
      runs.map(
        (call) =>
          (call.body as { input: { messages: { content: string }[] } }).input.messages[0]!.content,
      ),
    ).toEqual(["first", "second"]);
    expect((runs[0]!.body as { metadata: unknown }).metadata).toEqual({
      source: "demo-test",
      customer_company: "X",
      customer_plan: "plus",
      customer_region: "eu",
    });
    expect(JSON.stringify(agent.calls)).not.toContain("incident");
  });
});

describe("scenarioFeedback", () => {
  it("rates the last answer when the scenario has feedback", () => {
    const result = { runId: "run-2", threadId: "t", answer: { text: "", outputTokens: 0 } };
    expect(scenarioFeedback(scenario, result)).toEqual([
      { runId: "run-2", score: 0, comment: "no" },
    ]);
    expect(scenarioFeedback({ ...scenario, feedback: undefined }, result)).toEqual([]);
  });
});

describe("pickScenarios", () => {
  it("always includes one scenario from each required group", () => {
    for (const seed of [0, 0.3, 0.99]) {
      const picked = pickScenarios(scenarios, { count: 4, always: ["incident"] }, () => seed);
      expect(picked).toHaveLength(4);
      expect(picked[0]!.group).toBe("incident");
      expect(new Set(picked.map((entry) => entry.id)).size).toBe(4);
    }
  });
});

describe("sendScenarios", () => {
  it("counts turns and feedback, and a scenario that fails doesn't stop the rest", async () => {
    const agent = agentThatAnswers();
    const platform = createFakeApi({ "POST /feedback": () => ({}) });
    const broken = { ...scenario, id: "t-02", turns: [] };
    const summary = await sendScenarios(agent.api, platform.api, [scenario, broken], {
      concurrency: 1,
      source: "demo-test",
    });
    expect(summary).toEqual({ sent: 1, failed: 1, turns: 2, thumbsDown: 1, thumbsUp: 0 });
    expect(platform.calls[0]!.body).toMatchObject({ run_id: "run-2", key: "user_score", score: 0 });
    expect(scenarioMetadata(scenario, "s").source).toBe("s");
  });
});
