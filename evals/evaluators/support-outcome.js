// Hosted LangSmith code evaluator: the sandbox calls performEval and allows no imports, so every
// helper stays inside it. It scores only conversations that used the support desk, so a rate over
// `opened_ticket` is the share of support conversations that ended in a ticket.
// oxlint-disable-next-line no-unused-vars
function performEval(run, _example) {
  const SUPPORT_TOOLS = [
    "lookup_account",
    "check_service_status",
    "list_support_tickets",
    "create_support_ticket",
  ];

  const field = (message, name) => message.kwargs?.[name] ?? message[name];
  const calls = (run.outputs?.messages ?? []).flatMap(
    (message) => field(message, "tool_calls") ?? [],
  );
  const names = calls.map((call) => call.name).filter((name) => SUPPORT_TOOLS.includes(name));
  if (names.length === 0) return [];

  const opened = names.filter((name) => name === "create_support_ticket").length;
  return [
    {
      key: "opened_ticket",
      score: opened > 0 ? 1 : 0,
      comment: `${opened} ticket(s) opened; support tools called: ${[...new Set(names)].join(", ")}`,
    },
    {
      key: "checked_status_page",
      score: names.includes("check_service_status") ? 1 : 0,
      comment: "whether the agent looked at the status page in this conversation",
    },
  ];
}
