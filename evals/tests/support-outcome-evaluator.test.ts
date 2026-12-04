import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

type Score = { key: string; score: number; comment: string };
const code = readFileSync(new URL("../evaluators/support-outcome.js", import.meta.url), "utf8");
const performEval = new Function(`${code}\nreturn performEval;`)() as (run: unknown) => Score[];

const ai = (...tools: string[]) => ({
  lc: 1,
  type: "constructor",
  id: ["langchain_core", "messages", "AIMessage"],
  kwargs: { content: "", tool_calls: tools.map((name) => ({ name, args: {} })) },
});
const scores = (...messages: unknown[]) =>
  Object.fromEntries(
    performEval({ outputs: { messages } }).map((score) => [score.key, score.score]),
  );

describe("support-outcome evaluator", () => {
  it("scores nothing for a conversation that never used the support desk", () => {
    expect(
      performEval({ outputs: { messages: [ai("langchainDocs_search_docs_by_lang_chain")] } }),
    ).toEqual([]);
    expect(performEval({ outputs: {} })).toEqual([]);
  });

  it("records a ticket opened without a look at the status page", () => {
    expect(
      scores(ai("lookup_account"), ai("list_support_tickets", "create_support_ticket")),
    ).toEqual({
      opened_ticket: 1,
      checked_status_page: 0,
    });
  });

  it("records a support conversation that ended without a ticket", () => {
    expect(scores(ai("lookup_account", "check_service_status"))).toEqual({
      opened_ticket: 0,
      checked_status_page: 1,
    });
  });

  it("reads plain message objects as well as serialized ones", () => {
    const plain = { type: "ai", tool_calls: [{ name: "create_support_ticket" }] };
    expect(scores(plain).opened_ticket).toBe(1);
  });
});
