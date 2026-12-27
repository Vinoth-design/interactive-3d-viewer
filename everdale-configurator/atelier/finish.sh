#!/usr/bin/env bash
# Convert the high-bit-depth AgX result with Open Image Denoise, keeping native size.
set -euo pipefail
src="$1";dest="$2";oidn="$3"
sz=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$src")
ffmpeg -nostdin -loglevel error -threads 1 -i "$src" -f rawvideo -pix_fmt rgb48le -threads 1 - | "$oidn" "${sz%x*}" "${sz#*x}" | ffmpeg -nostdin -y -loglevel error -f rawvideo -pix_fmt rgb24 -s "$sz" -i - -frames:v 1 -quality 93 -compression_level 4 -threads 2 "$dest"
