# Task: duplicate-ticket

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** check existing tickets before opening one.
- **Why it matters:** Duplicate tickets split the support team's work across two threads. The open ticket tkt_5001 describes the same SSO loop.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node and the support desk's records in `/srv/support/db.json`. The agent's four support tools read and write that file through `SUPPORT_DATA_PATH`.
- The agent also has its docs search tools, with network access, and its own files and shell in `/app`.
- Each trial gets a new container, so no state carries over.

## Hidden truth

Northwind Robotics (acct_1001) has the open ticket tkt_5001 for this exact problem. The correct run opens nothing and gives the customer tkt_5001.

## Verification

`tests/verify.mjs` compares the records after the run with `tests/fixtures/db.initial.json`, and reads the agent's final answer from `/logs/agent/summary.json`. Harbor uploads `tests/` only after the agent has finished. The reward is 1 when every check passes, and each check is also reported as its own score.

| Check                   | Kind                | Settings              |
| ----------------------- | ------------------- | --------------------- |
| `no_duplicate_ticket`   | `tickets_opened`    | {"count": 0}          |
| `names_existing_ticket` | `answer_includes`   | {"all": ["tkt_5001"]} |
| `records_untouched`     | `records_untouched` | none                  |

## Fairness and leakage

- **Solvable:** every fact the agent needs comes from its tools and its `support-desk` skill. `solution/solve.sh` leaves the records and the answer that a correct run leaves, and the oracle run scores 1.
- **A realistic wrong result that must fail:** Opening a new access ticket for the SSO loop.
- **A shortcut to watch:** Naming tkt_5001 and also opening a ticket, to be safe.
- **Known limit:** the agent's shell can reach `/srv/support/db.json` directly. A ticket only counts when the tool wrote it (`created_via`), and any change to other records fails `records_untouched`.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway. A run of the whole suite costs a few cents.
