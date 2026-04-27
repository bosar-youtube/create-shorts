#!/bin/bash
# Extract a clip from a video file
# Usage: ./extract-clip.sh <input.mp4> <start_time> <duration> <output.mp4> [crop]
# crop = "portrait" (9:16 center crop) or "none" (keep original 16:9)
# Default: none (let Remotion handle framing)

INPUT="$1"
START="$2"
DURATION="$3"
OUTPUT="$4"
CROP="${5:-none}"

if [ -z "$INPUT" ] || [ -z "$START" ] || [ -z "$DURATION" ] || [ -z "$OUTPUT" ]; then
  echo "Usage: $0 <input.mp4> <start_time> <duration_seconds> <output.mp4> [portrait|none]"
  exit 1
fi

echo "Extracting clip: ${START} for ${DURATION}s (crop: ${CROP})"

if [ "$CROP" = "portrait" ]; then
  # Center crop to 9:16 portrait (for talking-head only)
  ffmpeg -y \
    -ss "$START" \
    -i "$INPUT" \
    -t "$DURATION" \
    -vf "crop=ih*9/16:ih:iw/2-ih*9/32:0" \
    -c:v libx264 -crf 18 -preset fast \
    -c:a aac -b:a 192k \
    "$OUTPUT" 2>&1 | tail -1
else
  # Keep original aspect ratio (for screen-share/mixed - Remotion handles framing)
  ffmpeg -y \
    -ss "$START" \
    -i "$INPUT" \
    -t "$DURATION" \
    -c:v libx264 -crf 18 -preset fast \
    -c:a aac -b:a 192k \
    "$OUTPUT" 2>&1 | tail -1
fi

echo "Done: $OUTPUT"
ffprobe -v quiet -print_format json -show_format -show_streams "$OUTPUT" 2>/dev/null | python3 -c "
import sys, json
d = json.load(sys.stdin)
s = [x for x in d['streams'] if x['codec_type']=='video'][0]
dur = float(d['format']['duration'])
size = int(d['format']['size']) / 1024 / 1024
print(f'{s[\"width\"]}x{s[\"height\"]} | {dur:.1f}s | {size:.1f}MB')
"
