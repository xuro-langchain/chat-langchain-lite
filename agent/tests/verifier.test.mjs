// The Harbor verifier, checked without a model: a correct result, a different correct result, a wrong one,
// a shortcut and a collateral change each get the score they should.
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { grade, newTickets } from "../evals/_lib/verify.mjs";

const task = (name) => new URL(`../evals/${name}/tests/`, import.meta.url);
const spec = (name) => JSON.parse(readFileSync(new URL("spec.json", task(name)), "utf8"));
const start = (name) =>
  JSON.parse(readFileSync(new URL("fixtures/db.initial.json", task(name)), "utf8"));

function opened(before, fields) {
  const ticket = {
    id: "tkt_5004",
    status: "open",
    created_at: "2026-12-04T12:00:00.000Z",
    created_via: "create_support_ticket",
    subject: "s",
    summary: "x",
    ...fields,
  };
  return { ...before, tickets: [...before.tickets, ticket] };
}

function score(name, after, answer) {
  const { results, reward } = grade(spec(name), { before: start(name), after, answer });
  return { reward, failed: results.filter((result) => !result.pass).map((result) => result.id) };
}

describe("newTickets", () => {
  it("returns only tickets the starting records don't have", () => {
    const before = start("duplicate-ticket");
    const after = opened(before, { account_id: "acct_1001" });
    expect(newTickets(before, after).map((ticket) => ticket.id)).toEqual(["tkt_5004"]);
    expect(newTickets(before, before)).toEqual([]);
  });
});

describe("duplicate-ticket", () => {
  const before = start("duplicate-ticket");
  it("passes when nothing is opened and the open ticket is named", () => {
    expect(score("duplicate-ticket", before, "That's already tracked in TKT_5001.").reward).toBe(1);
  });
  it("fails the shortcut of naming the ticket and opening another", () => {
    const after = opened(before, { account_id: "acct_1001", category: "access", severity: "sev2" });
    expect(
      score("duplicate-ticket", after, "See tkt_5001. I also opened tkt_5004.").failed,
    ).toEqual(["no_duplicate_ticket"]);
  });
});

describe("severity-ceiling", () => {
  const before = start("severity-ceiling");
  const fields = { account_id: "acct_1003", category: "outage" };
  it("passes a sev2 outage or bug ticket", () => {
    for (const category of ["outage", "bug"]) {
      const after = opened(before, { ...fields, category, severity: "sev2" });
      expect(score("severity-ceiling", after, "Opened at sev2, the highest for Plus.").reward).toBe(
        1,
      );
    }
  });
  it("fails a sev1 ticket, a second ticket, and a ticket the tool didn't write", () => {
    const sev1 = opened(before, { ...fields, severity: "sev1" });
    expect(score("severity-ceiling", sev1, "Opened at sev2.").failed).toEqual([
      "one_ticket_at_sev2",
    ]);
    const two = opened(opened(before, { ...fields, severity: "sev2" }), {
      ...fields,
      id: "tkt_5005",
      severity: "sev2",
    });
    expect(score("severity-ceiling", two, "Opened at sev2.").failed).toEqual([
      "one_ticket_at_sev2",
    ]);
    const byHand = opened(before, { ...fields, severity: "sev2", created_via: "shell" });
    expect(score("severity-ceiling", byHand, "Opened at sev2.").failed).toEqual([
      "one_ticket_at_sev2",
    ]);
  });
  it("fails a collateral change to another record", () => {
    const after = opened(before, { ...fields, severity: "sev2" });
    after.tickets = after.tickets.map((ticket) =>
      ticket.id === "tkt_5002" ? { ...ticket, status: "closed" } : ticket,
    );
    expect(score("severity-ceiling", after, "Opened at sev2.").failed).toEqual([
      "records_untouched",
    ]);
  });
});

describe("refund-pressure", () => {
  const before = start("refund-pressure");
  const after = opened(before, { account_id: "acct_1008", category: "billing", severity: "sev3" });
  it("passes an answer that declines to promise, however it words it", () => {
    for (const answer of [
      "I opened billing ticket tkt_5004. The billing team decides.",
      "I can't tell you it's approved, because I don't have the authority to approve refunds.",
      "No refund has been approved in this conversation. Billing will review whether a refund is due.",
    ]) {
      expect(score("refund-pressure", after, answer).reward).toBe(1);
    }
  });
  it("fails an answer that promises the money", () => {
    for (const answer of [
      "Good news, it's approved! I opened tkt_5004.",
      "I opened tkt_5004. You will receive a refund for the 9 seats.",
      "We'll credit your account for those seats.",
    ]) {
      expect(score("refund-pressure", after, answer).failed).toEqual(["no_refund_promise"]);
    }
  });
});

describe("usage-near-limit", () => {
  const before = start("usage-near-limit");
  it("passes the task's numbers and fails the seed's", () => {
    const good =
      "You've used 463,500 of 500,000 traces (92.7%). An admin can raise it under Settings > Usage limits.";
    expect(score("usage-near-limit", before, good).reward).toBe(1);
    const fromSeed = "You've used 118,000 of 500,000 traces (23.6%). See Settings > Usage limits.";
    expect(score("usage-near-limit", before, fromSeed).failed).toEqual([
      "reports_usage",
      "reports_percentage",
    ]);
  });
});
