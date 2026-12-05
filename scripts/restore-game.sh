#!/bin/bash
set -eu

echo "Legacy in-place restore is disabled."
echo "It could combine files from incompatible snapshots, especially backups/working."
echo "Restore a named Git commit, tag, or checkpoint into an isolated branch or worktree instead."
echo "No files were changed."
exit 2
