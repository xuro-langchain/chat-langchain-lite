# Own your Intelligence: demo runbook

Where each step of the demo script lives, what to click, and what is planted for it to find. Everything in LangChain Inc is attached to one agent, `chat-langchain-lite`.

## Where things are

| | LangChain Inc | Governance Demos |
|---|---|---|
| Workspace | LangChain Inc (`ebbaf2eb-769b-4505-aca2-d11de10372a4`) | LangSmith Demo (`a161cf91-652a-41f6-8a1a-355d67377ea1`) |
| Agent | [chat-langchain-lite](https://smith.langchain.com/o/ebbaf2eb-769b-4505-aca2-d11de10372a4/a/chat-langchain-lite), production and development | [chat-langchain-lite](https://smith.langchain.com/o/a161cf91-652a-41f6-8a1a-355d67377ea1/a/chat-langchain-lite), production only |
| Built from | `main` and `development` of `xuro-langchain/chat-langchain-lite`, on every push | `mda deploy` from `agent/`, with `agent/.env.governance.local` |
| Used for | Steps 1 to 4, and the review step | Step 5: policies and access control |

Keys are in `agent/.env`: `LANGSMITH_API_KEY` for LangChain Inc, `GOVERNANCE_LANGSMITH_API_KEY` for Governance Demos. The workspace ID for LangChain Inc is in `mise.local.toml`.

## What is planted

Four problems are in production on purpose. Don't fix them, and don't merge Engine's fix pull requests.

| Problem | Where it lives | What you see |
|---|---|---|
| Answers get cut off | `maxTokens: 900` in `agent/model.ts` | Long answers stop mid-sentence. Scripts the agent writes lose their content. |
| Unprofessional tone | The persona in `agent/instructions.md` | Emoji, slang, "LC" |
| Tickets for a known incident | `agent/skills/support-desk/SKILL.md` has no rule to check the status page | EU customers who report late traces get a new ticket, although incident `inc_2291` is open. `development` has the rule. |
| APAC customers can't be looked up | `STATUS_PAGES` in `agent/tools/support.ts` has no APAC entry | `lookup_account` throws for Monsoon Media and Okapi Insurance. The trace shows the failed tool call. Both branches have this. |

The traffic comes from `evals/dataset/scenarios.json`, which `scripts/build-scenarios.mjs` writes: 163 conversations in nine groups. Each trace carries `customer_plan`, `customer_region` and `customer_company` as metadata.

## Step 1. Build

1. Open the agent, then **Studio**. In the assistant dropdown, pick **chat-langchain-lite**. Studio selects `chat-langchain-lite--general-purpose` by default, which is the built-in subagent.
2. Ask: `Compare LangGraph checkpointers and the Store for long-term memory, with a short Python example of each.` The agent searches the docs, then runs its example in a sandbox (`execute`) before it answers.
3. Threads: the thread list is behind the menu icon at the top left of Studio. Send a follow-up on the same thread.
4. Checkpoints and forking: switch to **Graph**. The right panel lists every checkpoint of each turn. Hover one for **View state** and **Re-run from here**, which forks the thread from that point.
5. API spec: open the deployment URL with `/docs` added. Production is `https://a-chat-lan-production-63b2a-87873aec0a315654888e2f06d75d908c.us.langgraph.app/docs`.

Studio does not take a second message while a run is going, so double texting is not part of this step.

## Step 2. Improve at scale: Engine

1. Open **Tracing** and one long trace, to show what reading traces by hand is like.
2. Open **Engine**. The first scan found the cutoff, the incident tickets ("Support desk opens sev2 tickets for EU trace delays already covered by incident inc_2291") and the tone.
3. Open an issue and its traces. For the incident tickets, Engine proposes an edit to the skill in Context Hub and offers **Open PR**. Do not click **Apply**: it changes production's copy of the skill and fixes the planted problem for good. Fix verification is off in this workspace, so there is no "fix worked" verdict.
4. Goals: two are active, "Answers cite the docs they're based on" and "Lower cost per conversation". Create a third one live in the goal chat. Suggested wording: `Fewer support tickets that didn't need to be opened`. The metric `opened_ticket` is already on the traces, so the chart fills at once.

Say this about goals: a goal and a metric focus Engine's recommendations, and the chart shows whether a fix moved the metric. Engine does not tune its own configuration.

## Step 3. Improve hands-on: AI search and Chat

On **Tracing**, click the sparkle icon in the search bar. All three queries were tried on the planted traffic on December 3:

| Query | What it returns |
|---|---|
| `traces where the agent opened a support ticket even though the status page already showed an open incident` | The EU incident reports, at 90% confidence or more. It builds the filter `feedback.opened_ticket.score:1` and adds an AI condition. |
| `threads with more than 2 turns where the user got frustrated` | The self-hosted and BYOC conversations, as threads. It builds `turn_count:>2` and adds an AI condition. |
| `tool calls that errored for customers in the apac region` | The failed `lookup_account` calls. It builds `metadata.customer_region:apac` on the root run, and `run_type:tool, status:error`. |

Then open **Chat** on the same page and ask it to explain the pattern and add three of those traces to the `chat-langchain-lite` dataset.

## Step 4. Test

1. **Datasets & Experiments**: `chat-langchain-lite` has 42 examples and three experiments (production, development, development on gpt-6-luna).
2. Harbor: the dataset `chat-langchain-lite-harbor` has nine tasks and one experiment per branch. Production scored 6 of 9 and the candidate 8 of 9. Each task runs the agent in its own container and scores what it leaves behind. Open `agent/evals/known-incident/` to show a task: the instruction, the environment, the verifier, and the reference solution. Run the suite with `mise run //agent:harbor`.
3. **Simulations**: `chat-langchain-lite-support-desk`, built by Engine from the production traces and the repository.

## Step 5. Scale to an organization

Switch to the Governance Demos organization, workspace LangSmith Demo.

1. Tool policy. **Tools > Policies**: `chat-langchain-lite-no-docs-filesystem` blocks one docs tool for agents and leaves search allowed. It is always on. In Studio ask: `Read the docs page /langsmith/abac.mdx with the docs filesystem tool and tell me what it covers.` The tool call comes back with "Your organization's policy doesn't allow…", and the agent falls back to search.
2. Model policy. **LLM Gateway > Model Access**: `chat-langchain-lite-approved-models` is off. Turn it on, ask anything in Studio, and the run fails with `403 request blocked by gateway policies: chat-langchain-lite-approved-models`. Show the blocked request under **LLM Gateway > Traces**. Turn it off again.
3. Access control. The role "Support engineer (no conversation content)" sees every trace, its steps, timing, cost and scores. The policy "chat-langchain-lite: hide conversation content" hides inputs and outputs in projects tagged `Data-class: customer-conversations`. Sign in as a user with that role in a second window, open a trace, then ask Chat what the customer said. This needs a test user, and has not been rehearsed.
4. Review. Back in LangChain Inc: **Annotation Queues > chat-langchain-lite-triage**, and **Custom Apps > chat-langchain-lite-triage-sheet**.

The model route in Governance Demos: the agent calls that organization's gateway with the model `custom/chat-langchain-lite-claude-haiku`. That model configuration forwards to the LangChain Inc gateway with the key in the workspace secret `LANGCHAIN_INC_GATEWAY_KEY`.

## Keeping it fresh

| To do | Command |
|---|---|
| Send a few conversations, always with one incident report | `mise run demo:trickle` |
| Send every planted conversation | `mise run demo:prepare -- --only scenarios` |
| Rerun the Harbor suite for the checked-out branch | `mise run //agent:harbor` |
| Redeploy the governance agent | `cd agent && node_modules/.bin/mda deploy . --name chat-langchain-lite --agent-environment production --workspace-id a161cf91-652a-41f6-8a1a-355d67377ea1 --env-file .env.governance.local --yes` |

Do not run `demo:reset`, `demo:uninstall` or the Teardown workflow in the LangChain Inc workspace. They find some resources by name, and that workspace has other people's resources with almost the same names.

## Known issues

- **The custom app shows a warning banner.** `chat-langchain-lite-triage-sheet` calls LangSmith APIs that are retired on January 31, 2027. It works until then. The banner offers "Fix with Polly".
- **The workspace warns about deprecated endpoints** for the same reason: some of the setup scripts' calls are on the retirement list.
- **Trickle runs from the fork every four hours.** The fork's `LANGSMITH_API_KEY` secret works in this workspace, and the run on December 4 sent seven conversations. Health runs daily and will open a `demo-health` issue, because it expects fix verification. Both only keep the demo's data recent. Neither is shown in the demo.
- **The first two rounds of conversations understate the incident problem.** The agent then kept tickets in memory between conversations, so later incident reports were told a ticket already existed. Since commit `7f99342` each run starts from the same records, and 23 of 30 incident reports opened a ticket.
- **Stopped sandboxes stay for 14 days.** A sandbox stops after two idle minutes, and LangSmith deletes it 14 days later. The agent cannot shorten that.
- **Fix verification is off** in the LangChain Inc workspace. It needs the `enable_engine_issue_validation` flag.

## What was created by hand

These are not in a setup script yet. All are in the LangSmith Demo workspace of Governance Demos unless noted.

- Workspace secret `LANGCHAIN_INC_GATEWAY_KEY` and model configuration `chat-langchain-lite-claude-haiku`
- Tool Gateway server "LangChain docs" and tool kit `chat-langchain-lite`
- Tool policy `chat-langchain-lite-no-docs-filesystem` and gateway policy `chat-langchain-lite-approved-models`
- Tag `Data-class: customer-conversations` on the production tracing project
- Organization role "Support engineer (no conversation content)" and access policy "chat-langchain-lite: hide conversation content"
- In LangChain Inc: the Simulation `chat-langchain-lite-support-desk`, and the workspace feedback definition `answer_ok`
