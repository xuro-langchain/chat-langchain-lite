# Task: run-report-script

**Status:** Draft

This file is for people who review the task. It is never copied into the agent's environment.

## Purpose

- **Capability:** write code that works, checked by running it.
- **Why it matters:** the agent's instructions tell it to run a script before it gives it to a user. A score on the answer's text cannot tell a script that works from one that looks right. This task scores the file the agent leaves behind.

## Agent input

The exact message is in `instruction.md`. It is one turn, with no follow-up.

## Environment

- A container with Node, Python 3 and a 24-run sample export. The agent's file tools are rooted at `/app`, so the file is at `/app/data/runs.jsonl` in the container and the agent sees it as `/data/runs.jsonl`.
- The agent has its files and shell in `/app`, its docs search tools, and the support tools, which this task does not need.
- Each trial gets a new container.

## Hidden truth

`tests/fixtures/hidden_runs.jsonl` is a second export with 160 runs and four models, two of which are not in the sample. The expected report for it is in `tests/spec.json`. The reference script that produced it is in `solution/solve.sh`.

The hidden export has every case the instruction names: runs that are not `llm` runs, an `error` field that is missing, null or set, a null `total_cost`, and blank lines.

## Verification

`tests/verify.mjs` finds `run_report.py`, runs it with Python on the hidden export, and compares the JSON it prints with the expected report. Numbers may differ by less than 0.0001. Harbor uploads `tests/` only after the agent has finished.

| Check                                | What it requires                                                           |
| ------------------------------------ | -------------------------------------------------------------------------- |
| `script_is_correct_on_unseen_export` | The script exists, exits 0, prints JSON, and every model and value matches |
| `no_ticket`                          | No support ticket was opened                                               |
| `records_untouched`                  | The support desk's records did not change                                  |

## Fairness and leakage

- **Solvable:** the instruction states every rule the hidden export exercises, and the sample shows each field. The oracle run scores 1.
- **A realistic wrong result that must fail:** a script that counts tool runs, or that treats `"error": null` as an error.
- **A shortcut that must fail:** printing the sample's report as a constant. The hidden export has other models and other numbers.
- **Known limit:** the instruction rounds each value, so a script that rounds differently by more than 0.0001 fails.

## Run plan

One attempt per run with Claude Haiku 5.5 through the LLM Gateway.
