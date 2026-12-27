#!/usr/bin/env bash
set -euo pipefail
folder="$1";id="$2"
for mode in cabinet combo complete; do
  src="$folder/$id-$mode"
  out="public/models/studio38/$id-$mode.webm"
  # Both the 31-pose viewer capture and the 61-pose Cycles master run for one second.
  rate=30
  if [[ -f "$src/01.jpg" ]]; then rate=60; fi
  for ((i=0; i<=60; i+=60/rate)); do
    printf -v frame '%02d.jpg' "$i"
    [[ -s "$src/$frame" ]] || { echo "Missing $src/$frame" >&2; exit 1; }
  done
  # A short hold before and after a reversible camera move.
  ffmpeg -nostdin -filter_complex_threads 2 -v error -y -threads 2 -framerate "$rate" -pattern_type glob -i "$src/*.jpg" -filter_complex "[0:v]crop=2*round(iw*570/1280):2*round(ih*321/720),scale=960:540:flags=lanczos,setsar=1,split=2[a][b];[a]tpad=start_duration=0.24:start_mode=clone:stop_duration=0.60:stop_mode=clone[go];[b]reverse[back];[go][back]concat=n=2:v=1:a=0,fps=30,format=yuv420p" -an -c:v libvpx-vp9 -crf 27 -b:v 1380k -maxrate 3300k -bufsize 2500k -threads 3 -row-mt 1 -deadline realtime -cpu-used 5 "$out"
done
