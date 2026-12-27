#!/usr/bin/env bash
# The hold uses the same displayed frame. No interpolated pictures or pixel warps.
set -euo pipefail
for take in hampton-24-cabinet cambridge-24-combo; do
  key=${take##*-}
  ffmpeg -nostdin -v error -threads 2 -y -framerate 30 -i "$1/$take/%02d.jpg" \
    -vf "scale=960:540:flags=lanczos,tpad=start_duration=0.4:start_mode=clone:stop_duration=0.64:stop_mode=clone,setsar=1,format=yuv420p" \
    -c:v libvpx-vp9 -an -deadline realtime -cpu-used 4 -crf 25 -b:v 1900k -threads 3 -row-mt 1 public/models/studio38/$key-aisle.webm
done
