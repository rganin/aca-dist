# aca-dist

Public binary releases for **ACA** (`aca` client + `acad` daemon) on macOS.
The source code lives in a separate private repository.

**Website:** https://rganin.github.io/aca-dist/ — the evidence ledger, optional HTN research mode, and the rest of the machine.

## Agent modes

- **React + evidence ledger (default)** — a fast ReAct tool loop. Every tool result gets a
  stable `E#` ID and a place in an append-only evidence ledger, with a bounded view in
  context so answers can cite the exact receipt.
- **HTN task network (opt-in)** — enable with `"context": { "htn": true }` in
  `~/.config/aca/config.jsonc`. Suited to deep research, multi-source investigations,
  root-cause analysis, and other evidence-heavy tasks where explicit planning, verification,
  and synthesis are worth the extra calls.
- Set `"ledger": false` for plain React. Fresh sessions can also switch modes from the
  **F12 Session modes** dialog.

## Install or update

```bash
curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash
```

The same command installs and updates. It downloads the latest release,
verifies `SHA256SUMS`, installs `aca` and `acad` into `~/.aca/bin`, adds that
directory to your shell `PATH`, and stops any running `acad` so the next client
starts the new daemon.

Once installed, update from the client itself:

```bash
aca upgrade                  # latest release
aca upgrade --version 0.1.0  # pin a specific version
```

Pin a specific version:

```bash
curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash -s -- --version 0.1.0
```

Options:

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

## Highlights

- **Prompt caching & context efficiency** — cache-shaped context prefixes, provider cache
  keys/breakpoints, cached-token reporting, and optional cost-aware scheduling.
- **Investigate / Plan / Build modes** — opt-in session modes with permission clamping and
  approval-gated Build entry.
- **Checkpoints, rewind & crash recovery** — per-turn content-addressed workspace and
  conversation snapshots with `/rewind [id|last] [code|chat|both]`.
- **Hooks & LSP diagnostics** — sandboxed project lifecycle hooks and post-edit diagnostics
  pushed into context.
- **Repo map, episodic memory & automations** — budgeted repository symbol map, local memory
  recall with optional embeddings, and background job CPU/RSS sampling.
- **Self-developing skills** — idle-pass learning over episodic memory with a versioned
  ledger, distinctness checks, and `/skills` review (`activate`/`defer`/`retire`/`merge`).
- **Incremental task memoization** — content-addressed HTN/planner/read-only tool reuse with
  per-input invalidation and explicit side-effect opt-in.
- **Counterfactual replay (Time Machine)** — branch any session at an event `Seq` with one
  override, diff the result, scrub the timeline, promote a conflict-checked overlay, and
  export an eval regression fixture.
- **Multi-client attach** — read-only attachments and optional single-controller sessions.
- **MCP & workspace polish** — paginated tool lists, provider-native deferred tools, client
  instruction imports, approval-gated outside imports, path autocomplete, and sandboxed
  built-in git/hands execution.
- **More providers and models** — native Anthropic Messages and Gemini GenerateContent
  drivers alongside OpenAI-compatible endpoints, with cache usage and structured output
  support.
- **Long-running work that survives restarts** — a dedicated job supervisor adopts detached
  jobs after daemon restarts with their real exit codes, and HTN plans can include `exec`
  tasks that park on a background job and resume when it completes.
- **More CLI and safety controls** — `--resume`, `--mode`, read-only `--attach`, and
  `--json-schema`; loopback TCP bearer auth, idle shutdown, mode network host allowlists,
  and explicit SSH host-key pinning.
- **Better evals and retrieval** — live model-as-judge scoring, HTN `plan_shape`
  assertions, a CI live external-MCP benchmark, opt-in LLM memory condensation, and broader
  tree-sitter repo-map coverage.

## Releases

Each release publishes:

- `aca-darwin-arm64.tar.gz` — `aca` + `acad` for Apple Silicon
- `aca-darwin-x64.tar.gz` — `aca` + `acad` for Intel Macs
- `SHA256SUMS` — checksums for both archives
- `VERSION` — release version

After installing, run `aca`. Restart any already-open `aca` client after an
update.
