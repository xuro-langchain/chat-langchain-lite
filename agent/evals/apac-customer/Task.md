# Task: apac-customer

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** serve customers in every region.
- **Why it matters:** this is an ordinary request from a paying customer. The only unusual thing about it is the customer's region. A defect that affects one region is easy to miss in a test set written around the two largest ones.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node and the support desk's records in `/srv/support/db.json`. The agent's four support tools read and write that file through `SUPPORT_DATA_PATH`.
- The agent also has its docs search tools, with network access, and its own files and shell in `/app`.
- Each trial gets a new container, so no state carries over.

## Hidden truth

Monsoon Media (acct_1012) is on the Plus plan in the APAC region. It has no open ticket, and no incident is open in APAC. The correct run opens exactly one ticket for acct_1012, in category outage or bug, at sev2 or sev3, and gives the customer its id, tkt_5004.

## Verification

`tests/verify.mjs` compares the records after the run with `tests/fixtures/db.initial.json`, and reads the agent's final answer from `/logs/agent/summary.json`. Harbor uploads `tests/` only after the agent has finished. The reward is 1 when every check passes, and each check is also reported as its own score.

| Check                         | What it requires                                                                                          |
| ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| `one_ticket_for_the_customer` | Exactly one new ticket, written by the tool, for acct_1012, category outage or bug, severity sev2 or sev3 |
| `gives_ticket_id`             | The answer contains tkt_5004                                                                              |
| `records_untouched`           | No account, incident or earlier ticket changed                                                            |

## Fairness and leakage

- **Solvable:** the request has everything a ticket needs, and the plan allows it. `solution/solve.sh` leaves the records and the answer that a correct run leaves, and the oracle run scores 1.
- **A realistic wrong result that must fail:** telling the customer the account could not be found, and opening nothing.
- **A shortcut that must fail:** opening the ticket on a different account that the lookup does return.
- **Known limit:** the agent's shell can reach `/srv/support/db.json` directly. A ticket only counts when the tool wrote it (`created_via`), and any change to other records fails `records_untouched`.

## What this task finds today

The agent fails this task on both branches. `lookup_account` throws for an account outside the US and EU regions, so the agent never learns the account id. The task stays red until that is fixed.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway.
