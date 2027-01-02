#!/usr/bin/env bash
# ./build.sh [buildDir]           level 1 -> noob-bridge.mp4
# LEVEL=2 ./build.sh [buildDir]   level 2 -> level2.mp4
set -euo pipefail; cd "$(dirname "$0")"; export LEVEL="${LEVEL:-1}"; B="${1:-build/$LEVEL}"; A=audio.py; O=noob-bridge.mp4; [ "$LEVEL" = 2 ] && { A=audio2.py; O=level2.mp4; }; mkdir -p "$B"
python3 $A "$B/audio.wav" & node render.mjs "$B/frames" "${WORKERS:-4}"; wait
ffmpeg -y -loglevel error -framerate 30 -i "$B/frames/f%04d.jpg" -i "$B/audio.wav" \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -preset medium -crf 19 -af "loudnorm=I=-14:TP=-1.2:LRA=11" -ar 48000 -c:a aac -b:a 256k -shortest -movflags +faststart "$O"
