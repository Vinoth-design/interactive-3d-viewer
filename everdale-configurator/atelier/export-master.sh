#!/usr/bin/env bash
# Run against a complete, private native frame directory from the project root.
set -euo pipefail
src=$(realpath "$1")
dest=$(realpath -m "$2")
web=public/models/studio38
read -r -a ids <<< "$(node -p "require('./src/showroom/studio/data.json').rows.map(r=>r.id).join(' ')")"
[[ ${#ids[@]} -eq 13 ]]
for id in "${ids[@]}"; do
  for package in cabinet combo complete; do
    key="$id-$package"
    for i in {00..60}; do
      [[ -s "$src/$key/$i.jpg" ]] || { echo "Missing $key/$i.jpg" >&2; exit 1; }
    done
  done
done
ATELIER_UHD=1 node atelier/reel.mjs "$src" "$dest" "${ids[@]}"
python atelier/assemble.py "$dest"
python atelier/assemble.py "$dest" --hero
for id in "${ids[@]}"; do
  bash atelier/browser.sh "$src" "$id"
  for package in cabinet combo complete; do
    key="$id-$package"
    for frame in 00 60; do
      ffmpeg -nostdin -loglevel error -y -i "$src/$key/$frame.jpg" \
        -vf 'scale=1440:810:flags=lanczos' -frames:v 1 -quality 93 "$web/$key-$frame.webp"
    done
  done
done
bash atelier/thumbnails.sh
npm run verify:rooms
npm test
npm run offline
npm run build
