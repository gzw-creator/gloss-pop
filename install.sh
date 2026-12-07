#!/usr/bin/env sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"

if ! command -v orca >/dev/null 2>&1; then
  echo "orca CLI not found in PATH."
  echo "Add this folder in Orca Settings -> Plugins -> Development directories: $SCRIPT_DIR"
  exit 1
fi

echo "Installing Gloss Pop from $SCRIPT_DIR ..."
if [ $# -gt 0 ]; then
  orca plugin install "$SCRIPT_DIR" "$@"
else
  orca plugin install "$SCRIPT_DIR"
fi
