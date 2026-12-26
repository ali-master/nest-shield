# NestShield agent skills

Choose an entry below by the decision you need to make. Each directory is an independently installable [Agent Skill](https://agentskills.io/specification). Its SKILL.md explains the workflow, its references cover special cases, and its evals directory contains prompts and review criteria. The optional agents/openai.yaml supplies Codex display metadata.

## Install

Review the source before installation. The [skills.sh CLI](https://skills.sh/docs/cli) can list or install a selected skill from GitHub. The repository also contains contributor tools under .agents/skills. Use a named selection or the quoted prefix to limit installation to this collection.

```sh
# Inspect skills from a local checkout
npx skills add ./skills --list

# Install one project skill for Codex from GitHub
npx skills add ali-master/nest-shield --skill nest-shield-protection --agent codex

# Install the NestShield collection for Claude Code from GitHub
npx skills add ali-master/nest-shield --skill 'nest-shield-*' --agent claude-code

# Install all skills from a local checkout into another project
npx skills add /absolute/path/to/nest-shield/skills --skill '*' --agent codex
```

Use a local path for changes that have not reached the remote branch. The CLI installs guidance for the agent. Install application dependencies separately. For reproducible installs, review the project lockfile and pin a reviewed source revision using the [CLI source syntax](https://github.com/vercel-labs/skills/blob/main/docs/commands.md). Set `DISABLE_TELEMETRY=1` to opt out of CLI telemetry.

## Choose a workflow

The final column maps each [roadmap feature](../ROADMAP.md) to a primary skill. Related workflows can overlap. Use the link in the middle column for the entry point, then follow its task-specific references.

| Task | Skill | Roadmap IDs |
| --- | --- | --- |
| NestJS HTTP guards, decorators, weighted decisions and bypasses | [nest-shield-protection](nest-shield-protection/SKILL.md) | 1, 31, 35, 200 |
| Detector training, alerts, learned baselines and drift | [nest-shield-anomaly-detection](nest-shield-anomaly-detection/SKILL.md) | 170-175 |
| Limits, queues, deadlines, retries and dependency recovery | [nest-shield-resilience](nest-shield-resilience/SKILL.md) | 4-20, 56-57, 60, 62, 101-108, 117-124, 216-218, 235-242 |
| Shared state, distributed algorithms, leases and backend migration | [nest-shield-distributed](nest-shield-distributed/SKILL.md) | 91-100, 201-210, 251-258 |
| Revisions, rollout, approvals, governance and evidence | [nest-shield-policies](nest-shield-policies/SKILL.md) | 32-34, 36-40, 89, 133-140, 188-189, 191-192, 196-199, 211-215, 279-284 |
| Usage, settlement, entitlements, delivery and billing | [nest-shield-quotas](nest-shield-quotas/SKILL.md) | 2-3, 63-70, 109-116, 193-195, 227-234 |
| Input validation, identity, replay, abuse and egress | [nest-shield-request-security](nest-shield-request-security/SKILL.md) | 21-30, 125-132, 219-223, 226 |
| GraphQL, Socket.IO, gRPC and Nest message handlers | [nest-shield-transports](nest-shield-transports/SKILL.md) | 51-54, 224-225 |
| Broker intake, acknowledgements, transactions and database capacity | [nest-shield-workers](nest-shield-workers/SKILL.md) | 55, 58-59, 149-162 |
| Telemetry, incident investigation, exporter health and SLOs | [nest-shield-observability](nest-shield-observability/SKILL.md) | 41-50, 61, 82, 141-148, 243-250 |
| Model budgets, stream usage, MCP tools and agent execution | [nest-shield-ai](nest-shield-ai/SKILL.md) | 71-78, 163-169, 259-266 |
| Kubernetes, regional limits, service mesh and Terraform | [nest-shield-cloud](nest-shield-cloud/SKILL.md) | 176-180, 190, 267-272 |
| CLI, fixtures, migration, editor tooling and regression checks | [nest-shield-tooling](nest-shield-tooling/SKILL.md) | 79-81, 83-88, 181-185, 273-278 |
| Standalone packages, plugins, framework adapters and sidecars | [nest-shield-platform](nest-shield-platform/SKILL.md) | 90, 186-187, 285-290 |

## Version boundaries

The runnable examples target the published 3.0.0 surface. IDs 191–290 describe development work for 3.1.0 through 4.0.0. A workspace build can report the same package version as the registry artifact while exporting additional symbols. Inspect the resolved declarations and runtime exports before using a later API. An installed skill cannot make an unavailable package importable.

## Try a request

- “Use $nest-shield-protection to explain why our NestJS Fastify route returns 429 on request three.”
- “Use $nest-shield-distributed to check two replicas racing for the same final unit.”
- “Use $nest-shield-platform to check a plain Fastify app without NestJS dependencies.”
- “Use $nest-shield-quotas to reconcile two charge attempts after a delivery timeout.”

## Verify changes

Run `npm run test:skills` from the repository root with the workspace dependencies installed. The check builds the package, checks metadata and local references, compiles all fenced TypeScript examples, and executes the entry examples. It exercises HTTP requests on loopback with Express and Fastify and runs the normal/spike detector fixture. It does not send notifications or deploy infrastructure.

For behavior evaluation, choose a prompt from the relevant evals/evals.json and give the prompt alone to a clean agent with the skill installed. Compare the output and artifacts to the expected result, including denied requests and failure paths. Also try a neighboring task to check unwanted activation. A scenario file passing structural validation does not establish model accuracy.
