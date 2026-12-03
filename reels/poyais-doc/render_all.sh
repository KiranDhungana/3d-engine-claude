#!/bin/bash
# the whole Poyais documentary: Blender shots, sound, final video (run in the background)
cd "$(dirname "$0")"
S=$(date +%s)
python reel.py blender > blender_log.txt 2>&1; echo "blender done $(( $(date +%s)-S )) s" >> render_all.log
python reel.py sound >> render_all.log 2>&1
python reel.py render --draft >> render_all.log 2>&1
echo "all done $(( $(date +%s)-S )) s" >> render_all.log
