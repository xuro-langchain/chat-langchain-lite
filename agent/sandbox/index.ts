import { defineSandbox } from "managed-deepagents";

// Where the agent runs code before it answers with it. A sandbox opens only when a run uses it.
export const sandbox = defineSandbox({
  idleTtlSeconds: 600,
  defaultTimeout: 120,
});
