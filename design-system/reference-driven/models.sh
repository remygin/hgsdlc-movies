#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")/../.."
d=design-system/reference-driven
o=output/phase63/assets
mkdir -p "$o"
clang++ -std=c++17 -O3 -ffast-math "$d/clay.cpp" -o "$o/clay"
for k in 0 1 2 3 4 5; do
  n=768
  if [[ $k == 0 ]]; then n=1280; fi
  "$o/clay" "$k" "$n" 24 | ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgba -s "${n}x${n}" -i - -frames:v 1 "$o/model$k.png"
  echo "$k"
done
