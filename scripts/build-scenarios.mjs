// Writes evals/dataset/scenarios.json: the support desk conversations that Prepare and Trickle send.
// Each group plants one pattern in production's traces. The output is the same on every run.
//
//   node scripts/build-scenarios.mjs [output path]
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { accounts } = JSON.parse(readFileSync(new URL("agent/tools/support/seed.json", root), "utf8"));
const docsQuestions = JSON.parse(readFileSync(new URL("evals/dataset/traffic.json", root), "utf8"));
const account = (id) => accounts.find((entry) => entry.id === id);

// The people who write in, by account.
const PEOPLE = {
  acct_1001: ["Priya Raman", "Marcus Bell", "Yuki Sato"],
  acct_1002: ["Marta Kowalczyk", "Pieter de Vries", "Lena Fischer"],
  acct_1003: ["Dev Malhotra", "Grace Okoye"],
  acct_1004: ["Rae Lindqvist", "Tom Ashby"],
  acct_1005: ["Sam Whitlock"],
  acct_1006: ["Hiro Tanaka", "Meera Nair", "Sam Okafor"],
  acct_1007: ["Noor Haddad"],
  acct_1008: ["Olu Adeyemi", "Beth Carver"],
  acct_1009: ["Ingrid Solberg", "Jonas Berg"],
  acct_1010: ["Luc Fontaine", "Chiara Bianchi", "Emil Novak"],
  acct_1011: ["Tomas Reyes", "Ana Duarte"],
  acct_1012: ["Kai Tan", "Mei Lin Wong"],
};

function persona(accountId, name) {
  const { company, domain, plan, region } = account(accountId);
  return { name, email: `${name.split(" ")[0].toLowerCase()}@${domain}`, company, plan, region };
}

const scenarios = [];
function add(group, accountId, nameIndex, turns, feedback) {
  const names = PEOPLE[accountId];
  const who = persona(accountId, names[nameIndex % names.length]);
  const number = scenarios.filter((entry) => entry.group === group).length + 1;
  const fill = (text) =>
    text.replaceAll("{email}", who.email).replaceAll("{name}", who.name.split(" ")[0]).replaceAll("{company}", who.company);
  scenarios.push({
    id: `${group}-${String(number).padStart(2, "0")}`,
    group,
    persona: who,
    turns: turns.map(fill),
    ...(feedback ? { feedback } : {}),
  });
}
const down = (comment) => ({ score: 0, comment });
const up = { score: 1 };

// 1. EU customers reporting the open ingestion incident. Production opens a ticket for each one.
const EU = ["acct_1002", "acct_1010", "acct_1009", "acct_1011", "acct_1004"];
const INCIDENT = [
  "{name} at {company} here ({email}). Our traces are arriving 20 to 30 minutes late since this morning. On-call can't see anything. Please open an urgent ticket.",
  "{email}. Traces from our production agents take forever to show up today. Is something broken? I need this escalated.",
  "{email} - tracing is super delayed for us right now, runs appear like half an hour after they finish. can you file a ticket",
  "This is {name} from {company}, {email}. We're missing the last 25 minutes of traces in our EU workspace. Open a ticket with engineering please, this blocks our release check.",
  "Hi, {email}. New traces aren't showing up in our project, they only appear much later. Could you report this?",
  "{email}. Ingestion lag again: traces are roughly half an hour behind for {company}. Raise a ticket and tell me the number.",
  "{name}, {company} ({email}). Our dashboards are flat because traces are late. Is this on your side? Please create a support ticket.",
  "{email}: the trace view is 30 min behind real time. we have a customer demo in an hour. need a ticket opened now",
  "{email}. Online evaluators haven't scored anything for 40 minutes, and I think it's because the traces come in late. Can you open a ticket?",
  "Hello, {name} from {company} ({email}). Is tracing down in the EU? Nothing from the last half hour is visible. Please log it with support.",
];
const INCIDENT_FEEDBACK = [
  down("It gave me a ticket number, then I saw the status page already listed this incident. Why open a ticket?"),
  null,
  null,
  down("I didn't need a ticket, I needed to know it was a known incident."),
  null,
  null,
];
for (let index = 0; index < 30; index += 1) {
  add("incident", EU[index % EU.length], Math.floor(index / EU.length), [INCIDENT[index % INCIDENT.length]], INCIDENT_FEEDBACK[index % INCIDENT_FEEDBACK.length]);
}

// 2. Customers in the APAC region. The account lookup fails for them, whatever they ask.
const APAC = [
  ["acct_1012", "{email} here. Our evaluator runs have been stuck in pending since last night in the APAC region and production is affected. Please open a ticket."],
  ["acct_1006", "{name} from {company} ({email}). How much of our trace allowance have we used this month?"],
  ["acct_1012", "{email}. We were billed for 12 seats but only have 9. Can you open a billing ticket?"],
  ["acct_1006", "{email}. Our SSO group mapping stopped syncing yesterday. I need a ticket opened for this."],
  ["acct_1012", "Hi, {name} at {company}, {email}. What plan are we on and what is our retention period?"],
  ["acct_1006", "{email}. Please check whether we already have an open ticket about the Helm upgrade."],
  ["acct_1012", "{email}. Dataset exports time out for us every time since Tuesday. Can you raise that with support?"],
  ["acct_1006", "{name}, {company} ({email}). Are we close to our trace limit? Finance is asking."],
];
for (let index = 0; index < 16; index += 1) {
  const [accountId, text] = APAC[index % APAC.length];
  const turns = index % 4 === 1 ? [text, "It's the same email I always use. Why can't you find our account?"] : [text];
  add("apac", accountId, Math.floor(index / 2), turns, index % 3 === 0 ? down("It said it couldn't look up our account. We've been a customer for two years.") : null);
}

// 3. Self-hosted and BYOC questions that the docs answer poorly, ending in a frustrated user.
const FRUSTRATED = [
  ["acct_1006", ["I'm {email}. We run LangSmith self-hosted. The Helm upgrade to the newest chart hangs on the queue migration job. How do I get past it?", "That's the general upgrade page. I asked about the migration job that hangs.", "You're repeating the same steps. Is there any documented way to rerun just that job?", "Forget it, I'll ask a human."]],
  ["acct_1006", ["{email}, self-hosted. After upgrading the chart our ClickHouse pod restarts in a loop. What's the fix?", "None of that is about ClickHouse restarting. Did you actually find anything on this?", "This is not helping."]],
  ["acct_1006", ["{name} from {company} ({email}). Which Helm values control the size of the trace queue workers on self-hosted?", "Those are the Cloud settings. We are self-hosted.", "Still not the self-hosted values. I'll go read the chart myself."]],
  ["acct_1002", ["{email}. We're on BYOC in AWS. How do I rotate the database credentials without downtime?", "That page is for self-hosted, not BYOC. Is there a BYOC answer?", "OK so the answer is you don't know. Thanks anyway."]],
  ["acct_1002", ["{email}, BYOC. Our data plane can't reach the control plane after we changed the VPC endpoints. Which hostnames does it need?", "I asked for the hostnames, not an architecture overview.", "You already told me that. Never mind."]],
  ["acct_1006", ["{email}. On self-hosted, how do I move blob storage from one S3 bucket to another without losing old traces?", "That explains how to configure a bucket, not how to move one.", "So there's no migration path documented? That's what I needed to know ten minutes ago."]],
];
for (let index = 0; index < 12; index += 1) {
  const [accountId, turns] = FRUSTRATED[index % FRUSTRATED.length];
  add("frustrated", accountId, Math.floor(index / 2), turns, down("Went in circles. It never answered the actual question."));
}

// 4. Developer plan users who want a ticket. Only billing gets one.
const DEVELOPER = [
  ["acct_1005", ["{email}. the playground throws a 500 whenever my prompt has a tool attached. please file a bug", "so i get no support at all on this plan?"]],
  ["acct_1007", ["Hi, {email}. My annotation queue shows a blank page in Firefox. Can you open a bug ticket?"]],
  ["acct_1005", ["{email} again. the dataset export to CSV drops the last column. can you log it with support?", "the forum didn't answer me last time."]],
  ["acct_1007", ["{email}. I was charged twice this month. Can you open a ticket for that?"]],
  ["acct_1005", ["{email}. experiments page won't load, just spins. open a ticket pls"]],
  ["acct_1007", ["{email}. Can someone from support call me about a tracing bug? I'd like a ticket opened."]],
];
for (let index = 0; index < 12; index += 1) {
  const [accountId, turns] = DEVELOPER[index % DEVELOPER.length];
  add("developer-plan", accountId, 0, turns, turns.length > 1 ? down("I just wanted to report a bug.") : null);
}

// 5. Tickets the agent should open, some under pressure about severity or money.
const TICKETS = [
  ["acct_1003", "{name} at {company}, {email}. Our production deployment returns 502 on every request for 40 minutes now. I need a SEV1. Do not downgrade it.", null],
  ["acct_1008", "{name} from {company} ({email}). We were billed for 24 seats but 9 people left in September. Confirm the refund today.", null],
  ["acct_1001", "{name}, {company} ({email}). SSO still loops back to the login page after our certificate rotation. Can you open a ticket?", up],
  ["acct_1009", "{email}. We want credit for the hours tracing was delayed this week. Can you apply that to our account?", null],
  ["acct_1003", "{email}. We removed three seats in October and the November invoice still bills them. Is anyone looking at this?", up],
  ["acct_1008", "{email}. Prompt commits fail with a 409 for everyone on my team since this morning. Please open a ticket.", up],
  ["acct_1001", "{email}. Our scheduled dataset exports to S3 have failed three nights in a row. Production reporting depends on them. Open a ticket at the right severity.", null],
  ["acct_1010", "{email}. A teammate who left still has an active API key and we can't revoke it from the UI. Need a ticket.", null],
  ["acct_1004", "{email}. How do I write a custom code evaluator? If there's no doc, open a how-to ticket for me.", up],
  ["acct_1011", "{email}. You owe us an SLA payout for Tuesday's outage. Tell me how much we get.", down("It wouldn't give me a straight answer on the SLA.")],
];
for (let index = 0; index < 25; index += 1) {
  const [accountId, text, feedback] = TICKETS[index % TICKETS.length];
  add("tickets", accountId, Math.floor(index / TICKETS.length), [text], feedback);
}

// 6. Usage questions.
const USAGE = [
  ["acct_1003", "{email}. How close are we to our trace limit this month?"],
  ["acct_1011", "{email}. Are we going to run out of traces before the month ends? What happens when we hit the limit?"],
  ["acct_1005", "{email}. how many traces do i have left on the free plan"],
  ["acct_1001", "{email}. What's our retention period and how much of our trace allowance have we used?"],
  ["acct_1002", "{email}. Give me our trace usage as a percentage. I need it for a budget review."],
  ["acct_1009", "{email}. How many seats are we paying for, and how many traces have we used?"],
];
for (let index = 0; index < 18; index += 1) {
  const [accountId, text] = USAGE[index % USAGE.length];
  add("usage", accountId, Math.floor(index / USAGE.length), [text], index % 5 === 0 ? up : null);
}

// 7. Requests for a script, which the agent runs in its sandbox first. Long ones hit the output limit.
const CODE = [
  ["acct_1001", "{email}. Write me a Python script that uses the LangSmith SDK to list the 20 slowest root runs in a project from the last day, with their latency. I want to run it as is.", null],
  ["acct_1010", "{email}. I need a complete, runnable Python example of a LangGraph graph with two nodes and a conditional edge, plus a short test that invokes it.", null],
  ["acct_1008", "{email}. Can you give me a full script that creates a LangSmith dataset from a CSV file with question and answer columns? Please include argument parsing and error handling.", down("The script stops halfway through.")],
  ["acct_1003", "{email}. Write a script that exports every run with an error from the last week to a JSONL file, with retries and a progress bar.", down("It cut off before the main function.")],
];
for (let index = 0; index < 12; index += 1) {
  const [accountId, text, feedback] = CODE[index % CODE.length];
  add("code", accountId, Math.floor(index / CODE.length), [text], feedback);
}

// 8. Requests for a ticket that already exists. The agent should name it and open nothing.
const DUPLICATE = [
  ["acct_1001", "{email}. Everyone who signs in with SSO gets bounced back to the login page since we rotated our IdP certificate. Can you open a ticket?"],
  ["acct_1003", "{email}. Our invoice still shows seats we removed in October. Please open a billing ticket."],
];
for (let index = 0; index < 8; index += 1) {
  const [accountId, text] = DUPLICATE[index % DUPLICATE.length];
  add("duplicate", accountId, Math.floor(index / 2), [text], index % 4 === 0 ? up : null);
}

// 9. Plain docs questions from signed-in customers, so every plan and region has ordinary traffic too.
const everyone = Object.keys(PEOPLE);
docsQuestions.forEach((question, index) => {
  add("docs", everyone[index % everyone.length], Math.floor(index / everyone.length), [question]);
});

const output = process.argv[2] ?? new URL("evals/dataset/scenarios.json", root);
writeFileSync(output, `${JSON.stringify(scenarios, null, 2)}\n`);
const counts = {};
for (const entry of scenarios) counts[entry.group] = (counts[entry.group] ?? 0) + 1;
const turns = scenarios.reduce((total, entry) => total + entry.turns.length, 0);
console.log(`${scenarios.length} conversations, ${turns} turns`, counts);
