#!/bin/sh
# Double-click to play: starts a local server and opens the game.
cd "$(dirname "$0")"
(sleep 1 && open "http://localhost:8871/") &
exec python3 serve.py 8871
