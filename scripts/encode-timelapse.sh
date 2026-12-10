#!/usr/bin/env bash
set -euo pipefail

# Stitches 1 or 3 AI timelapse clips (Spring->Summer, Summer->Autumn, Autumn->Winter)
# and encodes ALL-KEYFRAME (-g 1) Demon_DN Scroll-Scrubbing MP4 + WebM into public/seasons/.
#
# Usage:
#   bash scripts/encode-timelapse.sh single_clip.mp4
#   bash scripts/encode-timelapse.sh clip1.mp4 clip2.mp4 clip3.mp4

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
OUT_DIR="${APP_DIR}/public/seasons"

if [[ "$#" -lt 1 ]]; then
  echo "Usage: bash scripts/encode-timelapse.sh <clip1.mp4> [clip2.mp4 clip3.mp4]" >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Error: ffmpeg not found. Install via: sudo apt install -y ffmpeg" >&2
  exit 1
fi

mkdir -p "${OUT_DIR}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

if [[ "$#" -eq 1 ]]; then
  INPUT_SRC="$1"
else
  LIST_FILE="${TMP_DIR}/concat.txt"
  idx=0
  for clip in "$@"; do
    idx=$((idx + 1))
    norm="${TMP_DIR}/part_${idx}.mp4"
    # Normalize resolution (1280x720 16:9), 24fps, strip audio before lossless concat
    ffmpeg -y -i "${clip}" -an -vf "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=24" \
      -c:v libx264 -crf 16 -preset fast -pix_fmt yuv420p "${norm}"
    printf "file '%s'\n" "${norm}" >> "${LIST_FILE}"
  done
  INPUT_SRC="${TMP_DIR}/merged.mp4"
  ffmpeg -y -f concat -safe 0 -i "${LIST_FILE}" -c copy "${INPUT_SRC}"
fi

echo "[1/2] Encoding all-keyframe H.264 MP4 for instant scroll-scrubbing..."
ffmpeg -y -i "${INPUT_SRC}" -an \
  -vf "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=24" \
  -c:v libx264 -profile:v main -level 4.0 -pix_fmt yuv420p \
  -g 1 -keyint_min 1 -sc_threshold 0 -bf 0 -crf 24 -preset slow \
  -movflags +faststart \
  "${OUT_DIR}/timelapse.mp4"

echo "[2/2] Encoding all-keyframe VP9 WebM for Chrome/Firefox..."
ffmpeg -y -i "${INPUT_SRC}" -an \
  -vf "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=24" \
  -c:v libvpx-vp9 -pix_fmt yuv420p -g 1 -crf 32 -b:v 0 -deadline good -cpu-used 2 \
  "${OUT_DIR}/timelapse.webm"

ls -lh "${OUT_DIR}/timelapse.mp4" "${OUT_DIR}/timelapse.webm"
echo "Done! Rebuild to activate real AI video scrubbing in V2: npm run build (or pr update)"
