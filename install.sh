#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_SRC="$REPO_ROOT/skills/agent-web-ranker"

for TARGET_DIR in "$HOME/.agents/skills" "$HOME/.claude/skills" "$HOME/.codex/skills"; do
  mkdir -p "$TARGET_DIR"
  LINK_PATH="$TARGET_DIR/agent-web-ranker"
  if [ -L "$LINK_PATH" ] || [ -e "$LINK_PATH" ]; then
    rm -rf "$LINK_PATH"
  fi
  ln -s "$SKILL_SRC" "$LINK_PATH"
  echo "Linked $LINK_PATH -> $SKILL_SRC"
done

echo "Installed agent-web-ranker skill for Antigravity, Claude Code, and Codex."
