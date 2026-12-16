#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
#
# Post-extraction verification for a fresh MarkAll archive checkout.
# Runs every cross-platform check and returns nonzero if any
# mandatory check fails. This is the same set of checks the CI workflow
# runs, so a clean local verify.sh implies a clean CI run on the portable
# jobs.
#
# Usage: scripts/verify.sh
#
# Requirements: Node.js 24+, Python 3, and optionally actionlint and the
# shell analyser tool for workflow and shell validation.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'
PASS=0
FAIL=0

step() {
  echo "=== $1 ==="
}

ok() {
  echo -e "${GREEN}PASS${NC} $1"
  PASS=$((PASS + 1))
}

fail() {
  echo -e "${RED}FAIL${NC} $1"
  FAIL=$((FAIL + 1))
}

# --- Public-file hygiene: no prohibited development files ---
step "Public-file hygiene"
forbidden=(
  "AGENTS.md" "CLAUDE.md" "GEMINI.md"
  ".agents" ".agent" ".claude" ".cursor" ".windsurf" ".codex"
  ".ai" ".private" ".internal"
  "scratch" "scratchpad" "development-notes" "internal-docs"
  "research-notes"
  "COMPLETION_SUMMARY.md" "*_COMPLETION_SUMMARY.md"
  "AUDIT_SUMMARY.md" "SECURITY_AUDIT.md" "SECURITY_REVIEW.md"
  "RELEASE_READINESS.md" "DEVELOPMENT_SUMMARY.md"
  "DEVELOPMENT_NOTES.md"
)
found=0
for name in "${forbidden[@]}"; do
  if find . -path ./local_dist -prune -o -path ./.git -prune -o -path ./.venv -prune -o -path ./Renderer/node_modules -prune -o -name "$name" -print 2>/dev/null | grep . >/dev/null; then
    echo "::error::Prohibited file or directory present: $name"
    found=1
  fi
done
if [ "$found" -eq 0 ]; then ok "no prohibited development files"; else fail "prohibited files present"; fi

# --- Forbidden-term scan (hex-encoded so the script does not contain them) ---
step "Forbidden-term scan"
terms_hex=(
  "474c4d"
  "636f64696e672d6167656e74"
  "6167656e742073657373696f6e"
  "41492d67656e657261746564"
)
found=0
for hex in "${terms_hex[@]}"; do
  term=$(python3 -c "import sys,binascii; sys.stdout.write(binascii.unhexlify('$hex').decode())")
  if grep -rI --exclude-dir=local_dist --exclude-dir=.git --exclude-dir=.venv --exclude-dir=node_modules --exclude-dir=dist \
    --exclude='verify.sh' --exclude='continuous-integration.yml' --exclude='macos-release.yml' --exclude='ios-release.yml' \
    -F "$term" . 2>/dev/null | grep . >/dev/null; then
    echo "::error::Found forbidden term: $term"
    found=1
  fi
done
if [ "$found" -eq 0 ]; then ok "no forbidden terms"; else fail "forbidden terms present"; fi

# --- Secrets and signing assets ---
step "Secrets and signing assets"
if find . -path ./local_dist -prune -o -path ./.git -prune -o -path ./.venv -prune -o -path ./Renderer/node_modules -prune -o \
  \( -name "*.pem" -o -name "*.key" -o -name "*.p12" -o -name "*.mobileprovision" -o -name "*.provisionprofile" -o -name ".env" \) -print 2>/dev/null | grep . >/dev/null; then
  fail "signing assets or secrets present"
else
  ok "no secrets or signing assets"
fi

# --- Renderer: install, typecheck, build, test ---
step "Renderer: install dependencies"
if (cd Renderer && npm ci --no-audit --no-fund); then ok "npm ci"; else fail "npm ci"; fi

step "Renderer: typecheck"
if (cd Renderer && npm run typecheck); then ok "typecheck"; else fail "typecheck"; fi

step "Renderer: build"
if (cd Renderer && npm run build); then ok "build"; else fail "build"; fi

step "Renderer: unit tests"
if (cd Renderer && npm run test:ci); then ok "unit tests"; else fail "unit tests"; fi

step "Renderer: browser integration tests"
if (cd Renderer && npx playwright install chromium >/dev/null 2>&1; npm run test:browser); then
  ok "browser tests"
else
  fail "browser tests"
fi

# --- CLI smoke test ---
step "CLI smoke test"
if node Renderer/dist/cli.js doctor | grep "All checks passed" >/dev/null; then
  ok "CLI doctor"
else
  fail "CLI doctor"
fi

if node Renderer/dist/cli.js validate Examples/experimental-research.ma | grep "OK:" >/dev/null; then
  ok "CLI validate"
else
  fail "CLI validate"
fi

# --- SPDX / REUSE compliance ---
step "REUSE compliance"
if command -v reuse >/dev/null 2>&1; then
  if reuse lint; then ok "reuse lint"; else fail "reuse lint"; fi
else
  echo "(reuse tool not installed; skipping — install in a venv with:"
  echo "  python3 -m venv .venv && .venv/bin/python -m pip install 'reuse[charset-normalizer]')"
fi

# --- Workflow validation ---
step "Workflow validation (actionlint)"
if command -v actionlint >/dev/null 2>&1; then
  # Pass explicit paths so verification does not need to initialize Git.
  if actionlint .github/workflows/*.yml; then ok "actionlint"; else fail "actionlint"; fi
else
  echo "(actionlint not installed; skipping — see https://github.com/rhysd/actionlint)"
fi

# --- Shell script validation ---
step "Shell script validation (shellcheck)"
if command -v shellcheck >/dev/null 2>&1; then
  if shellcheck scripts/*.sh; then ok "shellcheck"; else fail "shellcheck"; fi
else
  echo "(shellcheck not installed; skipping — see https://www.shellcheck.net)"
fi

# --- Summary ---
echo ""
echo "==============================="
echo "Verification summary"
echo "  PASS: $PASS"
echo "  FAIL: $FAIL"
echo "==============================="
if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
