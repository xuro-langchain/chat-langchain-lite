import { readFileSync, writeFileSync } from "node:fs";

import seed from "./seed.json" with { type: "json" };

export type Plan = "developer" | "plus" | "enterprise";
export type Category = "outage" | "bug" | "billing" | "access" | "how-to";
export type Severity = "sev1" | "sev2" | "sev3" | "sev4";

export interface Account {
  readonly id: string;
  readonly company: string;
  readonly domain: string;
  readonly plan: Plan;
  readonly region: string;
  readonly hosting: string;
  readonly seats: number;
  readonly monthly_trace_limit: number;
  readonly traces_used: number;
  readonly retention_days: number;
}

export interface Incident {
  readonly id: string;
  readonly title: string;
  readonly component: string;
  readonly region: string;
  readonly status: "investigating" | "monitoring" | "resolved";
  readonly started_at: string;
}

export interface Ticket {
  readonly id: string;
  readonly account_id: string;
  readonly subject: string;
  readonly category: Category;
  readonly severity: Severity;
  readonly status: "open" | "pending" | "closed";
  readonly summary: string;
  readonly created_at: string;
  readonly created_via: string;
}

export interface SupportData {
  readonly accounts: readonly Account[];
  readonly incidents: readonly Incident[];
  tickets: Ticket[];
}

export type NewTicket = Pick<
  Ticket,
  "account_id" | "subject" | "category" | "severity" | "summary"
>;

const normalize = (value: string) => value.trim().toLowerCase();

/**
 * The support desk's records. Deployed, they start from seed.json and live in memory. A test or a
 * Harbor task points SUPPORT_DATA_PATH at its own JSON file, and every ticket is written back to it.
 */
export class SupportStore {
  private readonly data: SupportData;

  constructor(
    data: SupportData,
    private readonly path?: string,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.data = { ...data, tickets: [...data.tickets] };
  }

  static fromEnv(env: Record<string, string | undefined>): SupportStore {
    const path = env.SUPPORT_DATA_PATH?.trim();
    if (!path) return new SupportStore(seed as SupportData);
    return new SupportStore(JSON.parse(readFileSync(path, "utf8")) as SupportData, path);
  }

  /** By account id, company name, or the domain of an email address. */
  findAccount(query: string): Account | undefined {
    const wanted = normalize(query);
    const domain = wanted.includes("@") ? wanted.slice(wanted.lastIndexOf("@") + 1) : wanted;
    return this.data.accounts.find(
      (account) =>
        account.id === wanted || account.domain === domain || normalize(account.company) === wanted,
    );
  }

  incidents(region?: string): Incident[] {
    return this.data.incidents.filter(
      (incident) => !region || incident.region === normalize(region),
    );
  }

  tickets(accountId: string): Ticket[] {
    return this.data.tickets.filter((ticket) => ticket.account_id === accountId);
  }

  createTicket(input: NewTicket): Ticket {
    const numbers = this.data.tickets.map((ticket) => Number(ticket.id.replace("tkt_", "")));
    const ticket: Ticket = {
      id: `tkt_${Math.max(5000, ...numbers) + 1}`,
      ...input,
      status: "open",
      created_at: this.now().toISOString(),
      created_via: "create_support_ticket",
    };
    this.data.tickets.push(ticket);
    if (this.path) writeFileSync(this.path, `${JSON.stringify(this.data, null, 2)}\n`);
    return ticket;
  }
}
