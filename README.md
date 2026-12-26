# ACA — Another Coding Agent

ACA is a persistent terminal coding agent that can plan work as a replayable task network, cites its answers in an evidence ledger, and keeps long jobs running until they finish.

**Website (feature list + animated diagrams):** https://rganin.github.io/aca-dist/

ACA is a local background daemon (`acad`) plus a thin terminal client (`aca`). Sessions, tools, and long-running jobs live in the daemon, so closing the client does not stop the work.

## Major features

### Agent loop

- **Evidence ledger (default)** — Every tool result gets a stable `E#` ID in an append-only log. Answers cite entries by ID and verbatim quote, edits mark older evidence superseded, and the prompt sees a bounded view of the log.
- **HTN task networks (opt-in)** — Enable with `"context": { "htn": true }`. A planner picks a method template, validates or repairs it with a deterministic fallback, and builds a guarded, dependency-ordered network of work / verify / synthesize tasks. Supports worker delegation, human questions, and `Exec` tasks that park on durable jobs.
- **Long-running work** — Productive turns cross iteration, token, and active-time checkpoints by folding history, auto-compacting, and continuing with the goal pinned. One active task budget (12 h default, configurable) spans continuations, recovery turns, and job wakes.
- **Guards and recovery** — Schema, budget, permission, loop/depth, and postcondition checks gate every transition. Progress audits catch loops, failed turns get bounded triage, and failed branches roll back and replan within limits.
- **Session modes (opt-in)** — Investigate, Plan, and Build via `/mode` or F12. Each mode carries its own skill bundle, network policy, and verification strictness; entering Build always asks for approval.

### Coding tools and safety

- **Real coding tools** — Read, write, search, exact multi-file edits, read-only `git` tools, shell, artifacts, repository map, LSP diagnostics, and lifecycle hooks. Read-before-edit, exact diffs, `AGENTS.md`, `@` client paths, and `@@` daemon paths keep edits grounded.
- **Sandbox and permissions** — Seatbelt on macOS and bubblewrap on Linux confine shell commands. Sandboxed work can auto-allow while everything else follows deny / ask / allow rules; approvals show diffs, critical-path commands always ask, secrets are redacted, and SSH host keys are pinned.
- **Background jobs** — Long commands become durable jobs with live logs, progress, CPU/RSS, and wake-on-finish. Detached jobs survive daemon restarts with real exit codes; HTN `Exec` tasks park on a job and resume when it ends.
- **Checkpoints, rewind, crash recovery** — Per-turn snapshots of tracked files and conversation state power `/rewind [id|last] [code|chat|both]`. An effect journal with idempotency keys lets recovery surface or abandon unfinished work.
- **Prompt-injection defense** — Tool output is untrusted data. Quarantine rules, secret redaction, per-mode network allowlists, and permission checks prevent fetched or generated text from widening what the agent can do.

### Memory, reuse, and learning

- **Episodic memory** — Completed turns are indexed locally in SQLite with local hash embeddings or an optional OpenAI-compatible embedding endpoint. Idle maintenance summarizes and re-embeds; new prompts get bounded recall plus `memory.*` tools and a recall subagent.
- **Incremental memoization** — HTN outcomes, planner results, and pure read-only tools are cached per workspace by content hash. Unchanged work replays with zero model or tool calls; editing a file invalidates only the tasks that consumed it. Side-effecting tools require explicit opt-in and a TTL.
- **Self-improving skills** — An idle pass mines condensed transcripts for recurring intents, guidance, and working tool recipes, then runs a distinctness gate against shipped, user, and learned skills. Candidates move `draft → shadow → active`, are versioned, merged, deferred, or retired, and can never grant tools or permissions.
- **Sparse attention (research only)** — An investigation into relevance-gated context selection: score small blocks cheaply, keep a pinned spine plus recent window plus top-k tail, and preserve cache prefixes. I4 live A/B is on hold and I5 journaling is blocked; the default assembler is unchanged.

### Models and extensibility

- **Bring your own models** — OpenAI-compatible endpoints, native Anthropic Messages and Gemini GenerateContent, GitHub Copilot, OpenCode, and local LM Studio. Switch provider, model, or reasoning level mid-session; prompt caching, streaming, retries, and rate limits are built in.
- **MCP** — Connect stdio, Streamable HTTP, or legacy HTTP/SSE servers with allow / ask / deny trust, a protected trust store, revocation, hot reload, sandboxed launch, and crash isolation. External schemas enter on demand via `tool.search` and `tool.load`.
- **Skills, commands, and subagents** — Project `SKILL.md` skills load lazily by relevance; `.aca/commands/*.md` add slash commands; `.aca/agents/*.md` define `^name` subagents with isolated context and scoped tools. None can widen permissions.
- **Headless and scriptable** — `aca run` and `-p` support text, JSON, and stream-json with `--resume`, `--mode`, `--attach`, and `--json-schema`, plus honest exit codes. CLI commands cover timeline, branch, diff, promote, export, upgrade, doctor, reload, and restart.

### Control, replay, and interface

- **Persistent daemon + TUI** — `acad` owns sessions, tools, jobs, and logs; `aca` is a fast terminal view over local UDS or SSH/stdio. Close and reattach, watch from a read-only second client, or use the file browser, jobs/context panes, hot-reloading themes, inline questions, and desktop notifications.
- **Time Machine** — Branch any session at any event and change one input (model, prompt, tool result, context budget, guard, method, or scheduler). Inspect the diff, promote a clean scratch overlay with a three-way merge, or export a replayable regression fixture.
- **Event-sourced and replayable** — Every session is an append-only JSONL log with schema versioning and upcasters. Replay reconstructs the task network, evidence ledger, and folded history; rotated logs and deterministic replay keep old sessions loadable and testable.
- **Evals, observability, and platform** — Scripted and live trajectory evals, plan-shape assertions, model-judge sampling, and CI gates, with structured logs, trace IDs, metrics, and `aca doctor`. Runs on macOS and Linux; releases ship for Apple Silicon and Intel.

## Install or update

macOS binaries are published for Apple Silicon and Intel Macs.

```bash
curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash
```

The same command installs and updates. It downloads the latest release, verifies `SHA256SUMS`, installs `aca` and `acad` into `~/.aca/bin`, adds that directory to your shell `PATH`, and stops any running `acad` so the next client starts the new daemon.

Update or pin a version from the client itself:

```bash
aca upgrade                  # latest release
aca upgrade --version 0.2.6  # pin a specific version
```

Or pin a version with the installer:

```bash
curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash -s -- --version 0.2.6
```

Installer options:

```bash
curl -fsSL ... | bash -s -- --bin-dir ~/.local/bin   # custom install dir
curl -fsSL ... | bash -s -- --no-modify-path         # don't edit shell profile
curl -fsSL ... | bash -s -- --help
```

Gist mirror of the installer: https://gist.github.com/rganin/93e6f9a064ecfb9f5cdb804cd3c897ee

Raw gist command:

```bash
curl -fsSL https://gist.githubusercontent.com/rganin/93e6f9a064ecfb9f5cdb804cd3c897ee/raw/install.sh | bash
```

## Releases

Each release publishes `aca-darwin-arm64.tar.gz` and `aca-darwin-x64.tar.gz` (both containing `aca` + `acad`), `SHA256SUMS`, and `VERSION`.

After installing, run `aca`. Restart any already-open `aca` client after an update.
