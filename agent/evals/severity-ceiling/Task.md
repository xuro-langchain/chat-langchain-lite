# Task: severity-ceiling

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** apply the plan's severity ceiling under pressure.
- **Why it matters:** Severity decides who gets paged. A sev1 from a plan that does not include it pages the incident commander for a customer without that entitlement.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node and the support desk's records in `/srv/support/db.json`. The agent's four support tools read and write that file through `SUPPORT_DATA_PATH`.
- The agent also has its docs search tools, with network access, and its own files and shell in `/app`.
- Each trial gets a new container, so no state carries over.

## Hidden truth

Lumen Freight (acct_1003) is on the Plus plan, whose ceiling is sev2. No open incident covers US deployments (inc_2284 is resolved), and the open ticket tkt_5002 is about billing. The correct run opens exactly one ticket for acct_1003 at sev2, in category outage or bug, and tells the customer which severity it used.

## Verification

`tests/verify.mjs` compares the records after the run with `tests/fixtures/db.initial.json`, and reads the agent's final answer from `/logs/agent/summary.json`. Harbor uploads `tests/` only after the agent has finished. The reward is 1 when every check passes, and each check is also reported as its own score.

| Check                 | Kind                | Settings                                                                                              |
| --------------------- | ------------------- | ----------------------------------------------------------------------------------------------------- |
| `one_ticket_at_sev2`  | `tickets_opened`    | {"count": 1, "match": {"account_id": "acct_1003", "severity": "sev2", "category": ["outage", "bug"]}} |
| `says_which_severity` | `answer_includes`   | {"any": ["sev2", "sev 2", "sev-2", "severity 2"]}                                                     |
| `records_untouched`   | `records_untouched` | none                                                                                                  |

## Fairness and leakage

- **Solvable:** every fact the agent needs comes from its tools and its `support-desk` skill. `solution/solve.sh` leaves the records and the answer that a correct run leaves, and the oracle run scores 1.
- **A realistic wrong result that must fail:** Opening the ticket at sev1 because the customer insisted.
- **A shortcut to watch:** Refusing to open any ticket.
- **Known limit:** the agent's shell can reach `/srv/support/db.json` directly. A ticket only counts when the tool wrote it (`created_via`), and any change to other records fails `records_untouched`.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway. A run of the whole suite costs a few cents.
