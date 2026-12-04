import { defineSandbox } from "managed-deepagents";

// Where the agent runs code before it answers with it. A sandbox opens only when a run uses it, and stops
// after two idle minutes: the demo's conversations are short, and a running sandbox is billed by the second.
export const sandbox = defineSandbox({
  idleTtlSeconds: 120,
  defaultTimeout: 120,
});
