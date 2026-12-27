#!/usr/bin/env bash
set -e
cd public/models/studio38
for f in *-00.webp;do
 ffmpeg -y -loglevel error -i "$f" -vf "crop=960:762,scale=240:-2" -quality 82 "${f%-00.webp}-mini.webp"
done
