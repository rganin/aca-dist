#!/usr/bin/env bash
#
# Install or update the released `aca` client + `acad` daemon on macOS.
#
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash
#   curl -fsSL ... | bash -s -- --version 0.1.0
#   ./install.sh --bin-dir ~/.local/bin --no-modify-path
#
# Environment:
#   ACA_VERSION          version to install (default: latest); leading "v" optional
#   ACA_BIN_DIR          destination directory (default: $HOME/.aca/bin)
#   ACA_RELEASE_REPO     GitHub repo hosting releases (default: rganin/aca-dist)
#   ACA_NO_MODIFY_PATH   set to 1 to skip updating the shell profile
#   ACA_FORCE            set to 1 to reinstall even when the version is current
#
set -euo pipefail

APP="aca"
DEFAULT_REPO="rganin/aca-dist"

MUTED='\033[0;2m'
RED='\033[0;31m'
NC='\033[0m'

info() { printf '==> %s\n' "$*"; }
warn() { printf 'warning: %s\n' "$*" >&2; }
die() { printf "${RED}error:${NC} %s\n" "$*" >&2; exit 1; }

usage() {
  cat <<EOF
ACA Installer (macOS)

Usage: install.sh [options]

Installs or updates the \`aca\` client and \`acad\` daemon together.

Options:
  -h, --help              Show this help
  -v, --version <version> Install a specific version (e.g. 0.1.0 or v0.1.0)
  -b, --bin-dir <dir>     Install directory (default: \$HOME/.aca/bin)
      --no-modify-path    Do not edit shell profile files

Environment:
  ACA_VERSION, ACA_BIN_DIR, ACA_RELEASE_REPO, ACA_NO_MODIFY_PATH, ACA_FORCE

Examples:
  curl -fsSL https://raw.githubusercontent.com/rganin/aca-dist/main/install.sh | bash
  curl -fsSL ... | bash -s -- --version 0.1.0
  ./install.sh --bin-dir ~/.local/bin
EOF
}

requested_version="${ACA_VERSION:-}"
bin_dir="${ACA_BIN_DIR:-$HOME/.aca/bin}"
modify_path=1
[ "${ACA_NO_MODIFY_PATH:-0}" = "1" ] && modify_path=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    -h|--help)
      usage
      exit 0
      ;;
    -v|--version)
      [[ -n "${2:-}" ]] || die "--version requires an argument"
      requested_version="$2"
      shift 2
      ;;
    -b|--bin-dir)
      [[ -n "${2:-}" ]] || die "--bin-dir requires an argument"
      bin_dir="$2"
      shift 2
      ;;
    --no-modify-path)
      modify_path=0
      shift
      ;;
    *)
      die "unknown option: $1 (try --help)"
      ;;
  esac
done

requested_version="${requested_version#v}"
bin_dir="${bin_dir%/}"
repo="${ACA_RELEASE_REPO:-$DEFAULT_REPO}"

# --- platform detection ----------------------------------------------------

raw_os="$(uname -s)"
case "$raw_os" in
  Darwin) os="darwin" ;;
  Linux)  os="linux" ;;
  *) die "unsupported operating system: $raw_os (macOS builds are available now)" ;;
esac

arch="$(uname -m)"
case "$arch" in
  arm64|aarch64) arch="arm64" ;;
  x86_64|amd64)  arch="x64" ;;
  *) die "unsupported architecture: $arch" ;;
esac

# A shell running under Rosetta on Apple Silicon should get the native arm64 build.
if [[ "$os" == "darwin" && "$arch" == "x64" ]]; then
  if [[ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" == "1" ]]; then
    arch="arm64"
  fi
fi

if [[ "$os" != "darwin" ]]; then
  die "no prebuilt binaries for $os yet (only darwin-arm64 and darwin-x64 are published)"
fi

asset="${APP}-${os}-${arch}.tar.gz"

# --- helpers ---------------------------------------------------------------

sha256_file() {
  local file="$1"
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$file" | awk '{print $1}'
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" | awk '{print $1}'
  else
    die "missing shasum or sha256sum"
  fi
}

fetch() {
  local url="$1" out="$2"
  curl -fsSL --retry 3 --retry-delay 1 -o "$out" "$url"
}

shell_path_config() {
  local shell_name rc path_line profile_dir
  shell_name="$(basename "${SHELL:-/bin/sh}")"
  case "$shell_name" in
    zsh)
      rc="${ZDOTDIR:-$HOME}/.zshrc"
      path_line="export PATH=\"${bin_dir}:\$PATH\""
      ;;
    bash)
      if [[ -f "$HOME/.bash_profile" ]]; then
        rc="$HOME/.bash_profile"
      else
        rc="$HOME/.bashrc"
      fi
      path_line="export PATH=\"${bin_dir}:\$PATH\""
      ;;
    fish)
      rc="${XDG_CONFIG_HOME:-$HOME/.config}/fish/config.fish"
      path_line="fish_add_path \"${bin_dir}\""
      ;;
    *)
      rc="$HOME/.profile"
      path_line="export PATH=\"${bin_dir}:\$PATH\""
      ;;
  esac

  profile_dir="$(dirname "$rc")"
  mkdir -p "$profile_dir"

  if [[ ! -f "$rc" ]]; then
    : > "$rc"
  fi

  if grep -Fxq "$path_line" "$rc" 2>/dev/null; then
    return 0
  fi

  if [[ -w "$rc" ]]; then
    printf '\n# aca\n%s\n' "$path_line" >> "$rc"
    info "added ${bin_dir} to PATH in ${rc}"
    SHELL_RC_UPDATED="$rc"
  else
    warn "could not write ${rc}; add this line manually:"
    printf '  %s\n' "$path_line" >&2
  fi
}

configure_path() {
  SHELL_RC_UPDATED=""
  case ":$PATH:" in
    *":${bin_dir}:"*) already_on_path=1 ;;
    *) already_on_path=0 ;;
  esac

  if [[ "$modify_path" == "1" ]]; then
    shell_path_config
  fi

  if [[ "$already_on_path" == "0" ]]; then
    if [[ "$modify_path" == "0" ]]; then
      printf 'note: %s is not on PATH; add this to your shell profile:\n' "$bin_dir" >&2
      local line="export PATH=\"${bin_dir}:\$PATH\""
      [[ "$(basename "${SHELL:-/bin/sh}")" == "fish" ]] && line="fish_add_path \"${bin_dir}\""
      printf '  %s\n' "$line" >&2
    else
      printf 'note: restart your shell (or source %s) to use `aca` from %s\n' \
        "${SHELL_RC_UPDATED:-your shell profile}" "$bin_dir" >&2
    fi
  fi
}

# --- resolve release -------------------------------------------------------

if [[ -n "$requested_version" ]]; then
  base_url="https://github.com/${repo}/releases/download/v${requested_version}"
else
  base_url="https://github.com/${repo}/releases/latest/download"
fi

tmp_dir="$(mktemp -d "${TMPDIR:-/tmp}/aca-install.XXXXXX")"
trap 'rm -rf "$tmp_dir"' EXIT

info "checking release metadata"
fetch "${base_url}/VERSION" "${tmp_dir}/VERSION" \
  || die "failed to fetch release metadata from ${base_url} (is the release published?)"
target_version="$(tr -d '[:space:]' < "${tmp_dir}/VERSION")"
if [[ -z "$target_version" ]]; then
  die "release metadata did not include a version"
fi
if [[ -n "$requested_version" && "$target_version" != "$requested_version" ]]; then
  die "requested version ${requested_version}, but the release reports ${target_version}"
fi

installed_version=""
if [[ -x "${bin_dir}/aca" ]]; then
  installed_version="$("${bin_dir}/aca" --version 2>/dev/null | awk '{print $2}' || true)"
fi

if [[ "$installed_version" == "$target_version" \
      && -x "${bin_dir}/acad" \
      && "${ACA_FORCE:-0}" != "1" ]]; then
  printf "${MUTED}aca %s is already installed in %s${NC}\n" "$target_version" "$bin_dir"
  configure_path
  exit 0
fi

if [[ -n "$installed_version" ]]; then
  info "updating ${APP} ${installed_version} -> ${target_version}"
else
  info "installing ${APP} ${target_version} (${os}-${arch})"
fi

fetch "${base_url}/SHA256SUMS" "${tmp_dir}/SHA256SUMS" \
  || die "failed to fetch SHA256SUMS"
fetch "${base_url}/${asset}" "${tmp_dir}/${asset}" \
  || die "failed to fetch ${asset}"

expected="$(awk -v f="$asset" '$2 == f { print $1; exit }' "${tmp_dir}/SHA256SUMS")"
[[ -n "$expected" ]] || die "checksum for ${asset} not found in SHA256SUMS"
actual="$(sha256_file "${tmp_dir}/${asset}")"
if [[ "$actual" != "$expected" ]]; then
  die "checksum mismatch for ${asset}: expected ${expected}, got ${actual}"
fi

mkdir -p "${tmp_dir}/unpack"
tar -xzf "${tmp_dir}/${asset}" -C "${tmp_dir}/unpack"
[[ -f "${tmp_dir}/unpack/aca" && -f "${tmp_dir}/unpack/acad" ]] \
  || die "release archive is missing aca or acad"

reported_version="$("${tmp_dir}/unpack/aca" --version 2>/dev/null | awk '{print $2}' || true)"
if [[ "$reported_version" != "$target_version" ]]; then
  die "release binary reports version '${reported_version}', expected '${target_version}'"
fi

# --- install atomically ----------------------------------------------------

mkdir -p "$bin_dir"
for bin in aca acad; do
  tmp_file="${bin_dir}/.${bin}.tmp.$$"
  install -m 755 "${tmp_dir}/unpack/${bin}" "$tmp_file"
  mv -f "$tmp_file" "${bin_dir}/${bin}"
done

# Stop a running daemon so the next client starts the newly installed build.
if pgrep -x acad >/dev/null 2>&1; then
  info "stopping the old aca daemon"
  pkill -x acad 2>/dev/null || true
  for _ in $(seq 1 40); do
    pgrep -x acad >/dev/null 2>&1 || break
    sleep 0.05
  done
fi

if pgrep -x aca >/dev/null 2>&1; then
  printf 'note: a running `aca` client still has the old binary loaded; restart it.\n' >&2
fi

configure_path

resolved="$(command -v aca 2>/dev/null || true)"
if [[ -n "$resolved" && "$resolved" != "${bin_dir}/aca" ]]; then
  warn "\`aca\` currently resolves to ${resolved}, not ${bin_dir}/aca"
  warn "open a new shell so ${bin_dir} is first on PATH, or run ${bin_dir}/aca directly"
fi

printf '\n'
info "installed"
"${bin_dir}/aca" --version
ls -l "${bin_dir}/aca" "${bin_dir}/acad"
printf '\nRun: %s/aca\n' "$bin_dir"
