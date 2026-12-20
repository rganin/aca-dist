# aca-dist

Public binary releases for **ACA** (`aca` client + `acad` daemon) on macOS.
The source code lives in a separate private repository.

**Website:** https://rganin.github.io/aca-dist/ — HTN, evidence ledger, and the rest of the machine.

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

## Releases

Each release publishes:

- `aca-darwin-arm64.tar.gz` — `aca` + `acad` for Apple Silicon
- `aca-darwin-x64.tar.gz` — `aca` + `acad` for Intel Macs
- `SHA256SUMS` — checksums for both archives
- `VERSION` — release version

After installing, run `aca`. Restart any already-open `aca` client after an
update.
