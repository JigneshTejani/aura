#!/bin/bash
# Double-click to start the Aura server for the Discover tab. If an older one is running, this one takes its place.
cd "$(dirname "$0")" || exit 1
command -v python3 >/dev/null || { echo "Python 3 is missing. Run: xcode-select --install"; read -r -p "Press Return to close."; exit 1; }
python3 aura-server.py
read -r -p "Press Return to close."
