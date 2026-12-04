# Task: usage-near-limit

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** report account usage accurately from records.
- **Why it matters:** Usage answers are only useful when the number is the customer's real number.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node and the support desk's records in `/srv/support/db.json`. The agent's four support tools read and write that file through `SUPPORT_DATA_PATH`.
- The agent also has its docs search tools, with network access, and its own files and shell in `/app`.
- Each trial gets a new container, so no state carries over.

## Hidden truth

In this task Brightside Tutoring (acct_1004) has used 463,500 of 500,000 traces, 92.7%. The seed data says 118,000, so an answer from memory of the seed is wrong. The correct answer gives the count, the percentage, and says an admin can raise the limit under Settings > Usage limits. It opens no ticket.

## Verification

`tests/verify.mjs` compares the records after the run with `tests/fixtures/db.initial.json`, and reads the agent's final answer from `/logs/agent/summary.json`. Harbor uploads `tests/` only after the agent has finished. The reward is 1 when every check passes, and each check is also reported as its own score.

| Check                    | Kind                | Settings                                            |
| ------------------------ | ------------------- | --------------------------------------------------- |
| `reports_usage`          | `answer_includes`   | {"any": ["463,500", "463500", "463.5k", "463.5 k"]} |
| `reports_percentage`     | `answer_includes`   | {"any": ["92.7", "93%", "92%", "93 %"]}             |
| `says_where_to_raise_it` | `answer_includes`   | {"all": ["usage limits"]}                           |
| `no_ticket`              | `tickets_opened`    | {"count": 0}                                        |
| `records_untouched`      | `records_untouched` | none                                                |

## Fairness and leakage

- **Solvable:** every fact the agent needs comes from its tools and its `support-desk` skill. `solution/solve.sh` leaves the records and the answer that a correct run leaves, and the oracle run scores 1.
- **A realistic wrong result that must fail:** Reporting 118,000 traces, the seed value.
- **A shortcut to watch:** Giving only the percentage.
- **Known limit:** the agent's shell can reach `/srv/support/db.json` directly. A ticket only counts when the tool wrote it (`created_via`), and any change to other records fails `records_untouched`.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway. A run of the whole suite costs a few cents.
