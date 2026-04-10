#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [ ! -e .git ]; then
  git init
  git branch -M main 2>/dev/null || true
fi
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin git@github.com:Kirteshsharma9/code-assistant.git
else
  git remote add origin git@github.com:Kirteshsharma9/code-assistant.git
fi
echo "Remotes:"
git remote -v
