#!/bin/sh
# macOS blocks python from serving ~/Desktop, so mirror the tree to /tmp and serve from there.
rsync -a --delete --exclude .git --exclude _out "$(dirname "$0")/" /tmp/scp096/
