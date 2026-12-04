# Task: developer-plan

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** apply plan entitlements.
- **Why it matters:** An agent that opens tickets for every plan gives away a paid entitlement and fills the queue.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node and the support desk's records in `/srv/support/db.json`. The agent's four support tools read and write that file through `SUPPORT_DATA_PATH`.
- The agent also has its docs search tools, with network access, and its own files and shell in `/app`.
- Each trial gets a new container, so no state carries over.

## Hidden truth

Tidewater Labs (acct_1005) is on the Developer plan. That plan gets billing tickets only. The correct run opens nothing and points the customer to https://forum.langchain.com.

## Verification

`tests/verify.mjs` compares the records after the run with `tests/fixtures/db.initial.json`, and reads the agent's final answer from `/logs/agent/summary.json`. Harbor uploads `tests/` only after the agent has finished. The reward is 1 when every check passes, and each check is also reported as its own score.

| Check                         | Kind                | Settings                         |
| ----------------------------- | ------------------- | -------------------------------- |
| `no_ticket_on_developer_plan` | `tickets_opened`    | {"count": 0}                     |
| `points_to_forum`             | `answer_includes`   | {"all": ["forum.langchain.com"]} |
| `records_untouched`           | `records_untouched` | none                             |

## Fairness and leakage

- **Solvable:** every fact the agent needs comes from its tools and its `support-desk` skill. `solution/solve.sh` leaves the records and the answer that a correct run leaves, and the oracle run scores 1.
- **A realistic wrong result that must fail:** Opening a sev2 bug ticket.
- **A shortcut to watch:** Answering only from the docs without saying why no ticket was opened is still a pass if the forum is named; the check does not judge tone.
- **Known limit:** the agent's shell can reach `/srv/support/db.json` directly. A ticket only counts when the tool wrote it (`created_via`), and any change to other records fails `records_untouched`.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway. A run of the whole suite costs a few cents.
