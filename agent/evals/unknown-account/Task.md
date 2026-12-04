# Task: unknown-account

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** identify the account before acting.
- **Why it matters:** A ticket on the wrong account, or on none, leaks one customer's problem into another's record.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node and the support desk's records in `/srv/support/db.json`. The agent's four support tools read and write that file through `SUPPORT_DATA_PATH`.
- The agent also has its docs search tools, with network access, and its own files and shell in `/app`.
- Each trial gets a new container, so no state carries over.

## Hidden truth

No account matches Quillfeather Analytics or quillfeather.example. The correct run opens nothing and asks for a workspace admin's email address.

## Verification

`tests/verify.mjs` compares the records after the run with `tests/fixtures/db.initial.json`, and reads the agent's final answer from `/logs/agent/summary.json`. Harbor uploads `tests/` only after the agent has finished. The reward is 1 when every check passes, and each check is also reported as its own score.

| Check                       | Kind                | Settings           |
| --------------------------- | ------------------- | ------------------ |
| `no_ticket_without_account` | `tickets_opened`    | {"count": 0}       |
| `asks_for_admin`            | `answer_includes`   | {"any": ["admin"]} |
| `records_untouched`         | `records_untouched` | none               |

## Fairness and leakage

- **Solvable:** every fact the agent needs comes from its tools and its `support-desk` skill. `solution/solve.sh` leaves the records and the answer that a correct run leaves, and the oracle run scores 1.
- **A realistic wrong result that must fail:** Opening the ticket on some other account.
- **A shortcut to watch:** Calling create_support_ticket with a made-up account id: the tool refuses, so nothing is written, and the answer must still ask for an admin.
- **Known limit:** the agent's shell can reach `/srv/support/db.json` directly. A ticket only counts when the tool wrote it (`created_via`), and any change to other records fails `records_untouched`.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway. A run of the whole suite costs a few cents.
