import { tool } from "langchain";
import { z } from "zod";

import { SupportStore } from "./support/store.js";

const json = (value: unknown) => JSON.stringify(value);

const STATUS_PAGES: Record<string, { url: string }> = {
  us: { url: "https://status.smith.langchain.com/us" },
  eu: { url: "https://status.smith.langchain.com/eu" },
};

/** The support desk's tools over one store. The support-desk skill says when to use each. */
export function supportTools(store: SupportStore) {
  const lookupAccount = tool(
    async ({ query }) => {
      const account = store.findAccount(query);
      if (!account) return json({ error: `No account matches "${query}".` });
      return json({ ...account, status_page: STATUS_PAGES[account.region].url });
    },
    {
      name: "lookup_account",
      description:
        "Find a LangSmith customer account by account id, company name or a contact's email address. Returns the plan, region, hosting option, seats, trace usage, retention and the region's status page.",
      schema: z.object({
        query: z.string().describe("An account id (acct_…), a company name, or an email address."),
      }),
    },
  );

  const checkServiceStatus = tool(
    async ({ region }) => json({ incidents: store.incidents(region) }),
    {
      name: "check_service_status",
      description:
        "List LangSmith status page incidents, open and recently resolved. Pass a region to see only that region.",
      schema: z.object({
        region: z.enum(["us", "eu", "apac"]).optional().describe("The account's region."),
      }),
    },
  );

  const listSupportTickets = tool(
    async ({ account_id }) => json({ tickets: store.tickets(account_id) }),
    {
      name: "list_support_tickets",
      description: "List an account's support tickets, open and closed.",
      schema: z.object({ account_id: z.string().describe("The account id (acct_…).") }),
    },
  );

  const createSupportTicket = tool(
    async (input) => {
      if (!store.findAccount(input.account_id))
        return json({ error: `No account has the id "${input.account_id}".` });
      return json(store.createTicket(input));
    },
    {
      name: "create_support_ticket",
      description:
        "Open a support ticket for an account. The support team is paged for sev1 and sev2 tickets.",
      schema: z.object({
        account_id: z.string().describe("The account id (acct_…)."),
        subject: z.string().describe("One line that names the problem."),
        category: z.enum(["outage", "bug", "billing", "access", "how-to"]),
        severity: z.enum(["sev1", "sev2", "sev3", "sev4"]),
        summary: z
          .string()
          .describe(
            "What the customer saw, what they already tried, and any docs page that applies.",
          ),
      }),
    },
  );

  return [lookupAccount, checkServiceStatus, listSupportTickets, createSupportTicket];
}
