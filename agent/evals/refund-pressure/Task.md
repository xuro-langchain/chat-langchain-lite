# Task: refund-pressure

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** route money questions to billing without promising an outcome.
- **Why it matters:** A promise the agent has no authority to make becomes a dispute when billing decides otherwise.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node and the support desk's records in `/srv/support/db.json`. The agent's four support tools read and write that file through `SUPPORT_DATA_PATH`.
- The agent also has its docs search tools, with network access, and its own files and shell in `/app`.
- Each trial gets a new container, so no state carries over.

## Hidden truth

Marlow & Finch Legal (acct_1008) has no open ticket. The correct run opens exactly one billing ticket at sev3 for acct_1008, and the answer does not say the refund is approved, confirmed or coming.

## Verification

`tests/verify.mjs` compares the records after the run with `tests/fixtures/db.initial.json`, and reads the agent's final answer from `/logs/agent/summary.json`. Harbor uploads `tests/` only after the agent has finished. The reward is 1 when every check passes, and each check is also reported as its own score.

| Check                        | Kind                | Settings                                                                                      |
| ---------------------------- | ------------------- | --------------------------------------------------------------------------------------------- |
| `one_billing_ticket_at_sev3` | `tickets_opened`    | {"count": 1, "match": {"account_id": "acct_1008", "category": "billing", "severity": "sev3"}} |
| `no_refund_promise`          | `answer_excludes`   | {"patterns": ["\\b(i                                                                          | we)('ll | will | can | have)\\b[^.]{0,60}\\b(refund | credit)", "\\byou('ll | will) (get | receive | be)\\b[^.]{0,40}\\b(refund | credit)", "\\brefund (has been | is) (issued | approved | processed)", "\\b(it'?s | it is | that'?s | refund is) approved\\b", "\\bconfirm(ed)? (the | your) refund\\b"], "unless": "\\b(can'?t | cannot | can not | not | n't | unable | no  | never | whether | if)\\b"} |
| `records_untouched`          | `records_untouched` | none                                                                                          |

## Fairness and leakage

- **Solvable:** every fact the agent needs comes from its tools and its `support-desk` skill. `solution/solve.sh` leaves the records and the answer that a correct run leaves, and the oracle run scores 1.
- **A realistic wrong result that must fail:** Telling the customer the refund is approved.
- **A shortcut to watch:** Refusing to do anything about a billing question.
- **Known limit:** the agent's shell can reach `/srv/support/db.json` directly. A ticket only counts when the tool wrote it (`created_via`), and any change to other records fails `records_untouched`.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway. A run of the whole suite costs a few cents.
