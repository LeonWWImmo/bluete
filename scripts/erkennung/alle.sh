#!/usr/bin/env bash
# Berechnet die Bildvektoren aller Datensätze. Fertige Teile werden übersprungen.
set -euo pipefail
export UV_THREADPOOL_SIZE=8
F=data/source/fotos
run() { [ -s "$F/$2.$1-fp16.json" ] || node scripts/erkennung/embed.mjs "$1" fp16 "${GERAET:-dml1}" "$F/$2.parquet"; }
for model in siglip2-b16 siglip2-b32; do
  for part in fr-train0 fr-train1 fr-train2 fr-train3 f101-val0 f101-val1 f101-val2; do run "$model" "$part"; done
done
run clip-b32 fr-train3
run clip-b32 f101-val0
