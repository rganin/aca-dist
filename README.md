# ACA

**ACA** is an AI coding agent that lives in your terminal. A persistent background daemon
(`acad`) keeps sessions, tools, and long-running jobs alive, while the `aca` client gives
you a fast TUI, a scriptable CLI, and JSON output.

**Website:** https://rganin.github.io/aca-dist/

## Features

- **Flexible agent modes** — Start with a fast chat loop that cites the evidence behind
  every answer, or turn on task-network (HTN) planning for deep research and large
  changes. See [Agent modes](#agent-modes) below.
- **Bring your own models** — Works with OpenAI-compatible APIs, Anthropic Claude, Google
  Gemini, GitHub Copilot, OpenCode, and local LM Studio. Switch provider, model, or
  reasoning level mid-session; prompt caching lowers the cost of repeated context.
- **Real coding tools, safely** — Read, search, edit, inspect Git, and run shell commands
  with exact diffs, read-before-edit, a repository map, `AGENTS.md` instructions, hooks,
  and language-server diagnostics (LSP). Sandboxed execution, approvals, permission modes,
  network allowlists, and SSH host-key pinning keep risky actions under control.
- **Long-running work that survives** — Tasks keep working across per-turn checkpoints and
  automatic context compaction until finished or their active task budget runs out (12 h
  default, configurable). Background jobs report live progress and logs. Detached jobs
  survive daemon restarts with their real exit codes, and planned tasks can wait on a job
  and resume when it finishes.
- **Never lose work** — Persistent sessions, per-turn checkpoints, `/rewind`, crash
  recovery, resume/fork/rename, and read-only attach from another terminal.
- **Time Machine** — Branch any session at any event, change one input (model, prompt, or
  tool result), inspect the diff, promote a clean overlay back to your workspace, or
  export it as a replayable regression test.
- **Extensible and scriptable** — Connect MCP servers over stdio, HTTP, or SSE; add
  project skills, slash commands, and subagents; enable local memory and learned skills
  that improve from repeated workflows. `aca run` supports text, JSON, and streaming JSON
  output with `--resume`, `--mode`, `--attach`, and `--json-schema`.
- **A terminal UI built for work** — File browser, jobs and context panes, built-in and
  hot-reloading custom themes, inline questions and approvals, and desktop notifications
  when a prompt needs you.

## Agent modes

- **React + evidence ledger (default)** — a fast tool loop where every tool result gets a
  stable reference in an append-only evidence ledger, so answers can cite their receipts.
- **Task-network planning (HTN, opt-in)** — enable with `"context": { "htn": true }` in
  `~/.config/aca/config.jsonc`. Adds explicit planning, verification, and synthesis for
  deep research, multi-source investigation, root-cause analysis, and large refactors.
- **Session modes** — opt-in Investigate / Plan / Build transitions via
  `/mode [investigate|plan|build]` or the **F12 Session modes** dialog; entering Build
  always asks for approval.
- Set `"ledger": false` for plain React.

## Install or update

macOS binaries are published for Apple Silicon and Intel Macs.

```bash
curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash
```

The same command installs and updates. It downloads the latest release, verifies
`SHA256SUMS`, installs `aca` and `acad` into `~/.aca/bin`, adds that directory to your
shell `PATH`, and stops any running `acad` so the next client starts the new daemon.

Once installed, update or pin a version from the client itself:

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

Gist mirror of the installer:
https://gist.github.com/rganin/93e6f9a064ecfb9f5cdb804cd3c897ee

Raw gist command:

```bash
curl -fsSL https://gist.githubusercontent.com/rganin/93e6f9a064ecfb9f5cdb804cd3c897ee/raw/install.sh | bash
```

## Releases

Each release publishes:

- `aca-darwin-arm64.tar.gz` — `aca` + `acad` for Apple Silicon
- `aca-darwin-x64.tar.gz` — `aca` + `acad` for Intel Macs
- `SHA256SUMS` — checksums for both archives
- `VERSION` — release version

After installing, run `aca`. Restart any already-open `aca` client after an update.
