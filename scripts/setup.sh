#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="${1:---all}"

echo "Repo root: $REPO_ROOT"

chmod +x "$REPO_ROOT/scripts/render_png.sh" 2>/dev/null || true

# 1. Scaffold local memory folder
MEMORY_DIR="$REPO_ROOT/linkedin-memory"
mkdir -p "$MEMORY_DIR"
if [ -f "$REPO_ROOT/memory.example/post-log.md" ] && [ ! -f "$MEMORY_DIR/post-log.md" ]; then
  cp "$REPO_ROOT/memory.example/post-log.md" "$MEMORY_DIR/post-log.md"
  echo "Created starter $MEMORY_DIR/post-log.md"
fi

if [ -f "$REPO_ROOT/.env.example" ] && [ ! -f "$REPO_ROOT/.env" ]; then
  cp "$REPO_ROOT/.env.example" "$REPO_ROOT/.env"
  echo "Created starter $REPO_ROOT/.env"
fi

# 2. Claude Code skill symlinks
if [ "$MODE" = "--claude" ] || [ "$MODE" = "--all" ]; then
  mkdir -p "$REPO_ROOT/.claude/skills"
  for dir in "$REPO_ROOT"/skills/*/; do
    name="$(basename "$dir")"
    target="$REPO_ROOT/.claude/skills/$name"
    if [ ! -e "$target" ]; then
      ln -s "../../skills/$name" "$target"
    fi
  done
  echo "Claude Code skill symlinks ready in $REPO_ROOT/.claude/skills"
fi

# 3. Antigravity plugin symlink & data dir
if [ "$MODE" = "--antigravity" ] || [ "$MODE" = "--all" ]; then
  AG_PLUGINS_DIR="$HOME/.gemini/config/plugins"
  AG_PLUGIN="$AG_PLUGINS_DIR/linkedin-skills"
  AG_DATA="$HOME/.gemini/config/plugin_data/linkedin-skills"
  mkdir -p "$AG_PLUGINS_DIR" "$AG_DATA"

  if [ -e "$AG_PLUGIN" ]; then
    echo "Antigravity plugin path already exists at $AG_PLUGIN (left untouched)."
  else
    ln -s "$REPO_ROOT" "$AG_PLUGIN"
    echo "Linked Antigravity plugin: $AG_PLUGIN -> $REPO_ROOT"
  fi

  if [ -f "$REPO_ROOT/memory.example/post-log.md" ] && [ ! -f "$AG_DATA/post-log.md" ]; then
    cp "$REPO_ROOT/memory.example/post-log.md" "$AG_DATA/post-log.md"
    echo "Created starter Antigravity post-log at $AG_DATA/post-log.md"
  fi
fi

echo ""
echo "Setup complete! Next:"
echo "  1. (Optional) Fill .env for Publora / Apify / Pixfaro / Telegram."
echo "  2. (Optional) Telegram setup: node scripts/telegram_approval.mjs init --token <BOT_TOKEN>"
echo "  3. Start Claude Code or Antigravity and ask it to draft a LinkedIn post or analyze reach."
