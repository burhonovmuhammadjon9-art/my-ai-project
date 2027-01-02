#!/usr/bin/env bash
# Renders everything from source into noob-bridge.mp4
set -euo pipefail; cd "$(dirname "$0")"; B="${1:-build}"; mkdir -p "$B"
python3 audio.py "$B/audio.wav" & node render.mjs "$B/frames" "${WORKERS:-4}"; wait
ffmpeg -y -loglevel error -framerate 30 -i "$B/frames/f%04d.jpg" -i "$B/audio.wav" \
  -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
  -c:v libx264 -preset medium -crf 19 -af "loudnorm=I=-14:TP=-1.2:LRA=11" -ar 48000 -c:a aac -b:a 256k -shortest -movflags +faststart noob-bridge.mp4
