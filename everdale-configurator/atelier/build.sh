#!/usr/bin/env bash
# Run from the project root. Pass a build directory and path to OIDN helper.
set -euo pipefail
out=$(realpath -m "$1");dn=$(realpath "$2");dest=public/models/studio38
mkdir -p "$out"
node film/unpack.mjs "$out"
for id in cottage-48 cambridge-30 craye-60 hampton-24 stafford-48 hamlet-30 cambridge-48 cottage-30 craye-48 stafford-24 hampton-30 cambridge-24 cottage-60;do
 echo "BEGIN $id $(date)"
 blender -t 8 -b --python-exit-code 2 -P atelier/scene.py -- "$out" "$id" "$out" "${WIDTH:-1440}" "${SAMPLES:-8}" 0,60,61,121,122,182 save >"$out/$id.log" 2>&1 || { tail -14 "$out/$id.log";exit 2; }
 cp "$out/${id%-*}-decor.bin" "$dest/"
 for f in "$out/$id"-*.png;do
   name=$(basename "$f" .png)
   bash atelier/finish.sh "$f" "$dest/$name.webp" "$dn"
 done
 echo "READY $id $(date)"
done
cp "$out/camera.json" src/showroom/studio/paths.json
bash atelier/thumbnails.sh
