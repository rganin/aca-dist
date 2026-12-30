# ACA — Another Coding Agent

ACA is a persistent terminal coding agent that can plan work as a replayable task network, cites its answers in an evidence ledger, and keeps long jobs running until they finish.

**Website (feature list + animated diagrams):** https://rganin.github.io/aca-dist/

ACA is a local background daemon (`acad`) plus a thin terminal client (`aca`). Sessions, tools, and long-running jobs live in the daemon, so closing the client does not stop the work.

**30-second demo:** [watch ACA fix a test, review the diff, and run background tests](https://rganin.github.io/aca-dist/#demo)

## Install

**macOS · Apple Silicon + Intel.** One command installs or updates `aca` and `acad`:

```bash
curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash
```

The installer downloads the latest release, verifies `SHA256SUMS`, installs `aca` and `acad` into `~/.aca/bin`, adds that directory to your shell `PATH`, and stops any running `acad` so the next client starts the new daemon. Run `aca` inside a project directory to start.

**Update from the client** (or pin a release):

```bash
aca upgrade                  # latest release
aca upgrade --version 0.2.15  # pin a specific version
```

**Pin a version with the installer:**

```bash
curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash -s -- --version 0.2.15
```

**Installer options:**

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

## Major features

### Agent loop

- **Simple ReAct loop (default)** — The default turn is a plain observe → call tools → answer loop with the evidence ledger, no upfront planner call. Best for most coding work: targeted edits, bug fixes with a clear reproduction, exploration where each step depends on what the last tool returned, and quick turns where planning would add cost without improving the result.
- **Evidence ledger (default)** — Every tool result gets a stable `E#` ID in an append-only log. Answers cite entries by ID and verbatim quote, edits mark older evidence superseded, and the prompt sees a bounded view of the log. [Diagram](https://rganin.github.io/aca-dist/#ledger)
- **HTN-style task planning (opt-in)** — Enable with `"context": { "htn": true }`. A planner picks a hand-written method template, validates or repairs the plan with a deterministic fallback, and builds a guarded, dependency-ordered network of work / verify / synthesize tasks. Supports worker delegation, human questions, and `Exec` tasks that park on durable jobs. **Fits best:** deep research, multi-source investigation, root-cause analysis, and long multi-phase jobs where falsification and an evidence-backed synthesis justify the extra planner and verify calls; small edits, clear-repro fixes, exploratory coding, quick turns, and tightly coupled cross-branch changes stay faster on the default simple loop. **Focused by design:** template-guided plans sized to the goal — 6 tasks for ordinary work, 12 for research, and 20 for deep research (lower on small models; hard ceiling 32, override with `context.maxPlanTasks`) — are planned up front for predictable cost, and one bounded replan can refresh the remaining plan from the current point when findings change the picture. [Diagram](https://rganin.github.io/aca-dist/#htn)
- **Long-running work** — Productive turns cross iteration, token, and active-time checkpoints by folding history, auto-compacting, and continuing with the goal pinned. One active task budget (12 h default, configurable) spans continuations, recovery turns, and job wakes; approval and question waits are excluded.
- **GOAP recovery checkpoint** — When a planned HTN branch fails, a small deterministic goal-oriented planner (`crates/aca-goap`) derives facts from the evidence ledger and task states and selects a bounded recovery sequence: gather evidence when none is current, re-verify when verification is unresolved, then synthesize. No extra model call; the decision is journaled and replayed.
- **Guards and recovery** — Schema, budget, permission, loop/depth, and postcondition checks gate every transition. Progress audits catch cross-turn loops, failed turns get bounded triage, and failed branches roll back and replan within limits. Verification is bound to the matched test/build subcommand: masked compound commands (for example `build …; echo exit=$?; grep; tail`) are recorded as unverified, never as passes or recipes; project recipes, wrapper/PATH entry points, and fresh result artifacts feed the gate, briefs, and bounded retry/no-progress/long-job breakers. Final-answer checks reject unsupported verification claims, overclaimed completion contradicted by listed gaps, and unresolved checklist items; stale or misquoted evidence is surfaced as a caveat.
- **Context economy** — Typed, budgeted context segments for system/goal, instructions, bounded history, evidence, artifacts, repo map, diagnostics, and lazily loaded skills. Tool output stays verbatim until real input-budget pressure spills it to the content-addressed artifact store with a digest; it stays fetchable via `artifact.read`, and omitted evidence entries remain reachable via `evidence.read`. There is no implicit 4 KB live-spill or fixed 24k artifact-history cap; explicit `context.artifactHistoryTokens` can opt into folded-history pruning, and compaction summaries scale with the provider/runner window.
- **Session modes (opt-in)** — Investigate, Plan, and Build via `/mode` or F12. Each mode carries its own skill bundle, network policy, and verification strictness; auto-selection never enters Build, and entering Build always asks for approval.

### Coding tools and safety

- **Real coding tools** — Read, write, search, exact multi-file edits, read-only `git` tools, shell, artifacts, repo map, LSP diagnostics, and lifecycle hooks. Read-before-edit, exact diffs, `AGENTS.md`, `@` client paths, and `@@` daemon paths keep edits grounded.
  - Built-ins: `fs.read`, `fs.write`, `edit`, `edit.multi`, `search`, `shell`, `artifact.read`, `repo.map`, `git.status`, `git.diff`, `git.log`, `git.show`.
  - Editing safety: read-before-edit, unique-match and content-fingerprint staleness checks, unified diffs, paged 60 KiB reads, 32 KiB shell command cap (4 KiB inline argument cap), streamed tool output.
  - Project context: `AGENTS.md` hierarchy/imports/path-scoped rules, tree-sitter repo map with PageRank, lazy LSP diagnostics, sandboxed lifecycle hooks (PreToolUse, PostToolUse, PostToolUseFailure, Stop, SessionStart, PreCompact, PostCompact; exit 2 blocks and returns output to the model).
- **Sandbox and permissions** — Seatbelt on macOS and bubblewrap on Linux confine shell commands. Sandboxed work can auto-allow while everything else follows deny / ask / allow rules; approvals show diffs with allow once, allow similar, deny, and explain. Similar rules save durably for non-destructive prefixes and per session for destructive ones; critical-path commands always ask; secrets come from env/keychain/secrets file and are redacted; network allowlists apply per mode; SSH host keys are pinned.
- **Background jobs** — Long commands become durable jobs with live logs, parsed progress, CPU/RSS sampling, elapsed time, and wake-on-finish. Silence is advisory-only (never kills a job by itself); an explicit timeout, cancellation, or opt-in `jobs.maxBackgroundMs` runtime cap stops it. Detached jobs run under an out-of-daemon supervisor and survive restarts with real exit codes and log digests; orphan cleanup and reattachment are handled. HTN `Exec` tasks park on a job and resume when it ends.
- **Checkpoints, rewind, crash recovery** — Per-turn snapshots of tracked files and conversation state power `/rewind [id|last] [code|chat|both]`. An effect journal with idempotency keys lets recovery surface or abandon unfinished work.
- **Prompt-injection defense** — Tool output is untrusted data. Quarantine rules, secret redaction, per-mode network allowlists, and permission checks prevent fetched or generated text from widening what the agent can do.

### Memory, reuse, and learning

- **Episodic memory** — Completed turns are indexed locally in SQLite with local hash embeddings or an optional OpenAI-compatible embedding endpoint. Idle maintenance summarizes and re-embeds; automatic recall injection is opt-in (`memory.autoRecall: true`), and `memory.*` tools plus a recall subagent are available while enabled. Thinking and attachments are never indexed.
- **Incremental memoization** — HTN outcomes, planner results, and pure read-only tools are cached per workspace by content hash. Unchanged work replays with zero model or tool calls; editing a file invalidates only the tasks that consumed it. Side-effecting tools require explicit opt-in and a TTL; the workspace watcher marks affected entries stale.
- **Self-improving skills** — An idle pass mines condensed transcripts for recurring intents, guidance, and working tool recipes, then runs a distinctness gate against shipped, user, and learned skills. Candidates move `draft → shadow → active`, are versioned, merged, deferred, or retired, and can never grant tools or permissions. [Diagram](https://rganin.github.io/aca-dist/#skills)
- **Selective Context (experimental)** — Relevance-gated context selection: index small evictable blocks, score them cheaply against the current task, and assemble a cache-safe prompt with a pinned spine, recent window, and top-k tail while preserving prompt-cache prefixes. Pinned and permission-bearing segments are never candidates, dropped blocks stay addressable, and selection is journaled for replay. [Diagram](https://rganin.github.io/aca-dist/#selective-context)

### Providers and models

- **Supported providers**
  - **Bundled:** `opencode` (OpenCode Go/Console via `OPENCODE_API_KEY` or ACA's secrets file) and `copilot` (GitHub Copilot with ACA's own device login, its own stored token, and the account's full chat-capable model catalogue including enterprise/custom models). Both are always listed in `/providers`, with missing-credential reasons shown until configured.
  - **Local:** LM Studio (local or remote server; automatic chat-model discovery with loaded models first, embeddings excluded, no hard-coded model required) plus any local OpenAI-compatible server such as Ollama or llama.cpp.
  - **Native wire formats:** Anthropic Messages (`type: "anthropic"`) and Gemini GenerateContent (`type: "gemini"`), with streaming, tool calls, usage accounting, cache controls, and structured output support.
  - **OpenAI-compatible APIs:** OpenAI and compatible endpoints/gateways such as OpenRouter, Groq, Together, Fireworks, Mistral, DeepSeek, xAI, or your own server via `type: "openai_compatible"`.
- **Model and reasoning controls** — Switch provider, model, and reasoning level (`auto`, `low`, `medium`, `high`) mid-session with `/providers` or `/models` without restarting. In the provider modal, `m` opens the model list and `r` cycles reasoning; Enter applies at the next turn boundary and becomes the default for new sessions. The status bar shows `provider/model · reasoning:level`; choices persist per session and in `defaults.json`; catalogues refresh on open and context windows are discovered or probed (model names never cap the provider window; opt into narrowing with `context.workingTokens` or `context.modelProfiles`); unavailable providers stay visible with the reason.
- **Prompt caching and request resilience** — Caching is on by default with a cache-shaped prefix, per-provider cache keys/breakpoints, and usage reporting. OpenAI-compatible requests send `prompt_cache_key`; Anthropic supports up to four `cache_control` breakpoints; Gemini uses implicit prefix caching; dialects auto-detect or can be pinned per provider. Includes streaming SSE, retries with backoff/jitter, connect and idle timeouts, per-endpoint concurrency/rate limits, provider capability degradation, and secret resolution from env, keychain, or `secrets.env`.

### Extensibility and scripting

- **MCP** — Connect stdio, Streamable HTTP, or legacy HTTP/SSE servers with allow / ask / deny trust, a protected trust store, revocation, hot reload, sandboxed launch, and crash isolation. Global and per-project catalogs merge and dedupe by identity; health appears in the side panel; external schemas enter on demand via `tool.search` and `tool.load` as `mcp__<server>__<tool>`.
- **Skills, commands, and subagents** — Extend from the project or user config:
  - Skills: `.aca/skills/<name>/SKILL.md` (plus shipped explicit-only workflows like `aca-theme` and learned skills) load lazily by relevance and run via `/name` or auto-activation; `aca-theme` only runs when invoked explicitly or from the `/theme` action row. Saved test recipes stay project-local (`test_recipe target: project` appends `.aca/instructions`; `target: skill` writes an explicit-only project skill).
  - Commands: flat `.aca/commands/*.md` macros expand `$ARGUMENTS`/`$N`, appear in the slash palette and F1 help without shadowing built-ins, and can be queued mid-turn.
  - Subagents: `.aca/agents/*.md` define `^name` roles with isolated context, own budget/turn cap, scoped tools intersected with the parent, optional model override, and mode clamped so permissions cannot widen.
- **Headless and scriptable**
  - One-shot runs: `aca run` and `aca -p` support text, JSON, and streaming JSON (`session`, `delta`, `tool_call`, `tool_result`, `notice`, `result`, `stopped`, `error`) with `--resume`, `--mode`, `--attach` (read-only), and `--json-schema`. Exit codes: 0 answered, 1 error, 2 usage, 3 stopped by guard/budget, 130 interrupted.
  - CLI commands: `timeline`, `branch`, `diff`, `promote`, `export`, `upgrade`, `doctor`, `restart`, `reload`, plus `--workspace`, `--theme`, `--version`, and per-directory resume with `-c`.

### Interface, file manager, and editor

- **Workspace panes and composer**
  - Panes: Story (streamed chat, markdown, diffs, tool cards, foldable work groups), Plan (live HTN tree), Context (per-segment token usage and eviction), Tools, and Logs. A collapsible right side panel shows Jobs (spinners, elapsed time, progress, expandable output, cancel), Queued, and MCP sections with health counters; `Ctrl+O` or `/jobs` toggles it.
  - Composer: live activity line, always-visible context gauge (using `1M` wording for a 1M provider window), model/reasoning status, function bar, F1 help, slash-command palette with ghost completion, `@`/`@@` path completion, `^name` subagent mentions, mid-turn queued messages, multi-line input, `Ctrl+G` external `$EDITOR`, bracketed paste, paste of text/images/files.
  - Interaction and performance: mouse click/scroll and keyboard navigation, text selection with copy, copy fields for URLs/codes/values, cached/virtualized long-chat rendering, inline error cards, reconnect banner with snapshot + replay resync.
- **Questions and approvals** — Native question prompts with tabs, explained options, recommended badge, multi-select, free-form answers, and a countdown; any keypress adds 10 seconds. Auto-proceeds only when every tab has a recommended answer; otherwise waits; hang assessment handles stalled prompts. Approval modals show unified diffs with allow once, allow similar, deny, and explain (live advisory inference). Accept-edits can auto-apply workspace edits for the session while shell, git, sensitive paths, explicit asks, and read-only mode still gate.
- **Built-in file manager**
  - Navigation: `F10` toggles chat ⇄ files, `F9` flips both panes between `@` client and `@@` daemon, `F2` opens a dual-pane layout, `Tab` switches focus. Tree expand/collapse and scope-to-directory, `.`/`..` rows with browsing above the workspace, hidden-file toggle, recursive type-to-filter, natural list scrolling, mouse support, and `/files` from the composer.
  - Operations: multi-select with `Space` and Shift-range, `F5` copy, `F6` move, `F7` new directory, `F8` delete to system trash when available with overwrite/delete confirmation, atomic per-item partial-failure reporting, permission/readability detail line, auto-refresh when files change.
  - Deliberate limits: drag-and-drop, new-file, sorting controls, and trash browsing/restore are not included.
- **Preview and built-in editor** — `F3` opens a full-screen preview with parsed/raw Markdown toggle, content find on `F7`, and binary/oversize labels. `F4` opens a raw syntax-highlighted editor with save on `F2`/`Ctrl+S`, cursor and word movement, selection, cut/copy/paste, bracketed paste, and a dirty-close prompt (save, discard, keep editing). Local files fall back to `$VISUAL`/`$EDITOR` for binary, non-UTF-8, or large files; on the `@@` side both preview and editor read and write through the daemon.
- **Themes and appearance** — Built-ins are `default-dark`, `default-light`, `high-contrast`, and `mono`; `NO_COLOR`/`TERM=dumb` selects mono. User themes are JSONC files under `~/.config/aca/themes/` covering colors, styles, spacing, borders, symbols, and component sizes. Selection order: `--theme`, `ACA_THEME`, active-theme, legacy `theme.jsonc`, then environment default. `/theme` previews live, `/theme <name>`, `/theme list`, and `/theme reload` manage it; valid edits hot-reload. The selector's **Create or edit a theme…** row opens a dedicated session with the explicit-only `aca-theme` skill (which never auto-activates in ordinary sessions) and validated `theme` tool; built-ins stay read-only.
- **Dialogs, shortcuts, and attention** — Built-in slash commands: `/help`, `/new`, `/sessions`, `/fork`, `/rename`, `/cd`, `/providers`, `/models`, `/theme`, `/jobs`, `/files`, `/compact`, `/mode`, `/rewind`, `/timeline`, `/branch`, `/branch-diff`, `/promote`, `/export`, `/skills`, `/quit`, plus dynamic project commands and skills. `F1` opens help, `F12` opens session modes / welcome, `Ctrl+C` copies a selection or asks to exit, `Ctrl+R` refreshes the browser. When an approval or question needs input while the terminal is unfocused, ACA rings the bell and sends an OSC desktop notification (auto-detected; `ACA_BELL`, `ACA_NOTIFICATIONS`, `ACA_ATTENTION`, `ACA_NOTIFICATION_PROTOCOL` override).

### Control, replay, and platform

- **Persistent daemon and multi-client** — `acad` owns sessions, tools, jobs, and logs; `aca` is a thin view over owner-only local UDS or SSH/stdio, with optional loopback TCP bearer-token auth. Close and reattach, resync from snapshot + `since`-seq replay, or watch from a read-only second client (`multiClient.sharedControl` controls whether later attachments can mutate). Autostart, optional idle shutdown, graceful drain, `aca reload` (hot config), and `aca restart`. Sessions auto-name, use the launch directory as workspace, resume per directory with `-c`, and support fork, rename, delete, and a queryable session catalog.
- **Time Machine** — Branch any session at any event and change one input (model, prompt, tool result, context budget, guard, method, or scheduler). Inspect the diff, promote a clean scratch overlay with a three-way merge, or export a replayable regression fixture. TUI: `/timeline`, `/branch`, `/branch-diff`, `/promote`, `/export`; matching CLI subcommands exist. Live side effects are opt-in and bounded by `replay.branchMaxLive`.
- **Event-sourced and replayable** — Every session is an append-only JSONL log with schema versioning and pure upcasters. Replay rebuilds the task network, evidence ledger, and folded history exactly; deterministic replay records nondeterministic provider/tool I/O and re-applies it. Rotated JSONL segments and a session cap keep long-lived state manageable, and old logs stay loadable across schema versions.
- **Evals, observability, and diagnostics** — Scripted and live trajectory evals, plan-shape assertions, model-judge sampling, and CI gates ship with structured logs, trace IDs, and metrics. `aca doctor` reports config, providers, tools, sandbox runtime reasons, hooks, LSP, and MCP health; errors appear as inline TUI cards and JSON events in headless runs. Secret scanning/redaction applies to logs, artifacts, memories, and learned skills.
- **Platform, install, and remote** — Runs on macOS and Linux. Public macOS releases ship Apple Silicon and Intel binaries; the installer verifies `SHA256SUMS`, installs `aca` + `acad` into one directory, adds it to PATH, and stops a running daemon. `aca upgrade` updates or pins versions. Remote deployment supports a macOS client with a Linux daemon over SSH (musl builds, atomic releases, systemd service, health check, rollback, strict host-key/known-hosts pinning). Multi-root workspaces and `@`/`@@` path namespaces work across local and remote targets.

## Releases

Each release publishes `aca-darwin-arm64.tar.gz` and `aca-darwin-x64.tar.gz` (both containing `aca` + `acad`), `SHA256SUMS`, and `VERSION`.

After installing, run `aca`. Restart any already-open `aca` client after an update.
