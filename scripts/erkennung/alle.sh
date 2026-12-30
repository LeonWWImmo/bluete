#!/usr/bin/env bash
# Lädt die Trainingsfotos (3,4 GB) und berechnet ihre Bildvektoren. Fertiges wird übersprungen.
# GERAET=cpu rechnet ohne Grafikkarte, dml0 und dml1 wählen unter Windows die Karte.
set -euo pipefail
export UV_THREADPOOL_SIZE=8
F=data/source/fotos
FR=https://huggingface.co/datasets/zhiyingzou0202/food_recognition_2022_processed/resolve/main/data
F101=https://huggingface.co/datasets/ethz/food101/resolve/main/data
mkdir -p "$F"

vektoren() { # Name, Adresse
  [ -s "$F/$1.siglip2-b16-q4.json" ] && return
  [ -s "$F/$1.parquet" ] || curl -fL --retry 3 -o "$F/$1.parquet" "$2"
  node scripts/erkennung/embed.mjs siglip2-b16 q4 "${GERAET:-dml1}" "$F/$1.parquet"
}

for i in 3 0 1 2; do vektoren "fr-train$i" "$FR/train-0000$i-of-00004.parquet"; done
for i in 0 1 2; do vektoren "f101-val$i" "$F101/validation-0000$i-of-00003.parquet"; done
