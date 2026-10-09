#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
SESSION="trainiq"

for dependency in tmux npm go; do
  if ! command -v "$dependency" >/dev/null 2>&1; then
    printf 'Missing required command: %s\n' "$dependency" >&2
    exit 1
  fi
done

if ! tmux has-session -t "=$SESSION" 2>/dev/null; then
  # Create both panes before starting either process, so failures stay visible.
  LEFT_PANE="$(tmux new-session -d -s "$SESSION" -n dev -c "$ROOT_DIR/frontend" -P -F '#{pane_id}')"
  RIGHT_PANE="$(tmux split-window -h -t "$LEFT_PANE" -c "$ROOT_DIR/backend" -P -F '#{pane_id}')"
  tmux select-layout -t "$LEFT_PANE" even-horizontal
  tmux select-pane -t "$LEFT_PANE" -T frontend
  tmux select-pane -t "$RIGHT_PANE" -T backend
  tmux set-option -w -t "$LEFT_PANE" pane-border-status top
  tmux set-option -w -t "$LEFT_PANE" pane-border-format ' #{pane_title} '
  tmux send-keys -t "$LEFT_PANE" 'npx expo start -c ' Enter
  tmux send-keys -t "$RIGHT_PANE" 'go run .' Enter
  tmux select-pane -t "$LEFT_PANE"
fi

if [[ -n "${TMUX:-}" ]]; then
  exec tmux switch-client -t "=$SESSION"
else
  exec tmux attach-session -t "=$SESSION"
fi
