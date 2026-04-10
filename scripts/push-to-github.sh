#!/usr/bin/env bash
# Run from the project root: ./scripts/push-to-github.sh
# You will be prompted for SSH key passphrase (SSH) or username + PAT (HTTPS).

set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ORIGIN_SSH="git@github.com:Kirteshsharma9/code-assistant.git"
ORIGIN_HTTPS="https://github.com/Kirteshsharma9/code-assistant.git"

if [ ! -d .git ]; then
  echo "Initializing git repository…"
  git init
  git branch -M main
fi

if git remote get-url origin >/dev/null 2>&1; then
  echo "Remote origin already set to: $(git remote get-url origin)"
else
  echo "Adding origin (SSH). To use HTTPS instead, run:"
  echo "  git remote set-url origin $ORIGIN_HTTPS"
  git remote add origin "$ORIGIN_SSH"
fi

echo "Staging files…"
git add -A
git status

if git diff --cached --quiet 2>/dev/null && [ -z "$(git status -u --porcelain)" ]; then
  echo "Nothing to commit."
elif ! git diff --cached --quiet 2>/dev/null; then
  git commit -m "Code Assistant: Electron + OpenAI screen helper"
else
  git add -A && git commit -m "Update Code Assistant" || echo "No changes to commit."
fi

echo ""
echo "Pushing to origin main (you may be prompted for SSH passphrase or credentials)…"
git push -u origin main

echo "Done."
