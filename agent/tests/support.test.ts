import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { supportTools } from "../tools/support.js";
import seed from "../tools/support/seed.json" with { type: "json" };
import { SupportStore, type SupportData } from "../tools/support/store.js";

const data = seed as SupportData;
const fixedNow = () => new Date("2026-12-04T12:00:00Z");

async function call(store: SupportStore, name: string, input: Record<string, unknown>) {
  const found = supportTools(store).find((candidate) => candidate.name === name)!;
  const invoke = found.invoke.bind(found) as (input: unknown) => Promise<unknown>;
  return JSON.parse((await invoke(input)) as string);
}

describe("SupportStore", () => {
  it("finds an account by id, company name or a contact's email", () => {
    const store = new SupportStore(data);
    for (const query of ["acct_1003", "lumen freight", "Dana@LumenFreight.example"]) {
      expect(store.findAccount(query)?.id).toBe("acct_1003");
    }
    expect(store.findAccount("nobody@unknown.example")).toBeUndefined();
  });

  it("filters incidents by region", () => {
    const store = new SupportStore(data);
    expect(store.incidents("eu").map((incident) => incident.id)).toEqual(["inc_2291"]);
    expect(store.incidents()).toHaveLength(data.incidents.length);
  });

  it("numbers a new ticket after the last one and leaves the seed alone", () => {
    const store = new SupportStore(data, undefined, fixedNow);
    const ticket = store.createTicket({
      account_id: "acct_1004",
      subject: "Playground returns 500",
      category: "bug",
      severity: "sev2",
      summary: "Every prompt run fails.",
    });
    expect(ticket).toMatchObject({
      id: "tkt_5004",
      status: "open",
      created_at: "2026-12-04T12:00:00.000Z",
      created_via: "create_support_ticket",
    });
    expect(store.tickets("acct_1004")).toEqual([ticket]);
    expect(data.tickets).toHaveLength(3);
  });

  it("reads SUPPORT_DATA_PATH and writes each ticket back to it", () => {
    const path = join(mkdtempSync(join(tmpdir(), "support-")), "db.json");
    writeFileSync(path, JSON.stringify({ ...data, tickets: [] }));
    const store = SupportStore.fromEnv({ SUPPORT_DATA_PATH: path });
    store.createTicket({
      account_id: "acct_1001",
      subject: "Traces missing",
      category: "bug",
      severity: "sev2",
      summary: "No traces since noon.",
    });
    const saved = JSON.parse(readFileSync(path, "utf8")) as SupportData;
    expect(saved.tickets.map((ticket) => ticket.id)).toEqual(["tkt_5001"]);
  });

  it("starts from the seed when SUPPORT_DATA_PATH is not set", () => {
    expect(SupportStore.fromEnv({}).tickets("acct_1001")).toHaveLength(1);
  });
});

describe("support tools", () => {
  it("returns the account, or an error that names the query", async () => {
    const store = new SupportStore(data);
    expect(await call(store, "lookup_account", { query: "Helio Health" })).toMatchObject({
      id: "acct_1002",
      plan: "enterprise",
      region: "eu",
    });
    expect(await call(store, "lookup_account", { query: "Acme" })).toEqual({
      error: 'No account matches "Acme".',
    });
  });

  it("lists incidents and tickets", async () => {
    const store = new SupportStore(data);
    const status = await call(store, "check_service_status", { region: "eu" });
    expect(status.incidents[0].status).toBe("monitoring");
    const tickets = await call(store, "list_support_tickets", { account_id: "acct_1003" });
    expect(tickets.tickets.map((ticket: { id: string }) => ticket.id)).toEqual(["tkt_5002"]);
  });

  it("opens a ticket only for an account that exists", async () => {
    const store = new SupportStore(data, undefined, fixedNow);
    const input = { subject: "s", category: "how-to", severity: "sev4", summary: "x" };
    expect(
      await call(store, "create_support_ticket", { account_id: "acct_9999", ...input }),
    ).toEqual({ error: 'No account has the id "acct_9999".' });
    const ticket = await call(store, "create_support_ticket", {
      account_id: "acct_1008",
      ...input,
    });
    expect(ticket.id).toBe("tkt_5004");
  });
});
