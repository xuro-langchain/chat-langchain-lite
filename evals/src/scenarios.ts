import { ask, type AskResult } from "./agent.ts";
import type { Api } from "./api.ts";
import { mapPool } from "./pool.ts";
import { sample, sendFeedback, type Plan } from "./traffic.ts";

export interface Persona {
  readonly name: string;
  readonly email: string;
  readonly company: string;
  readonly plan: string;
  readonly region: string;
}

/** A scripted conversation with the support desk. `group` names the pattern it plants and never reaches the trace. */
export interface Scenario {
  readonly id: string;
  readonly group: string;
  readonly persona: Persona;
  readonly turns: readonly string[];
  readonly feedback?: { readonly score: 0 | 1; readonly comment?: string };
}

/** What a real app would know about its signed-in customer, so traces can be sliced by plan and region. */
export function scenarioMetadata(scenario: Scenario, source: string): Record<string, string> {
  return {
    source,
    customer_company: scenario.persona.company,
    customer_plan: scenario.persona.plan,
    customer_region: scenario.persona.region,
  };
}

/** Every turn on one thread, in order. The result is the last turn's. */
export async function runScenario(
  agentApi: Api,
  scenario: Scenario,
  source: string,
): Promise<AskResult> {
  const metadata = scenarioMetadata(scenario, source);
  let last: AskResult | undefined;
  for (const turn of scenario.turns) {
    last = await ask(agentApi, turn, { metadata, threadId: last?.threadId });
  }
  if (!last) throw new Error(`Scenario ${scenario.id} has no turns.`);
  return last;
}

/** People rate the answer they ended on. */
export function scenarioFeedback(scenario: Scenario, result: AskResult): Plan[] {
  return scenario.feedback ? [{ runId: result.runId, ...scenario.feedback }] : [];
}

/** `count` scenarios, with at least one from each of `always` so a planted pattern never goes stale. */
export function pickScenarios(
  scenarios: readonly Scenario[],
  options: { readonly count: number; readonly always?: readonly string[] },
  random: () => number,
): Scenario[] {
  const required = (options.always ?? []).flatMap((group) =>
    sample(
      scenarios.filter((scenario) => scenario.group === group),
      1,
      random,
    ),
  );
  const rest = scenarios.filter((scenario) => !required.includes(scenario));
  return [...required, ...sample(rest, Math.max(0, options.count - required.length), random)];
}

export interface ScenarioSummary {
  readonly sent: number;
  readonly failed: number;
  readonly turns: number;
  readonly thumbsDown: number;
  readonly thumbsUp: number;
}

export async function sendScenarios(
  agentApi: Api,
  platformApi: Api,
  scenarios: readonly Scenario[],
  options: { readonly concurrency: number; readonly source: string },
): Promise<ScenarioSummary> {
  const settled = await mapPool(scenarios, options.concurrency, async (scenario) => {
    try {
      return { scenario, result: await runScenario(agentApi, scenario, options.source) };
    } catch {
      return undefined;
    }
  });
  const done = settled.filter((entry) => entry !== undefined);
  const plan = done.flatMap(({ scenario, result }) => scenarioFeedback(scenario, result));
  await sendFeedback(platformApi, plan);
  return {
    sent: done.length,
    failed: settled.length - done.length,
    turns: done.reduce((total, { scenario }) => total + scenario.turns.length, 0),
    thumbsDown: plan.filter((entry) => entry.score === 0).length,
    thumbsUp: plan.filter((entry) => entry.score === 1).length,
  };
}
