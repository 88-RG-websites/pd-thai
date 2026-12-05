#!/usr/bin/env bash
# Gallery tiles and sizes. For every gallery master in
# src/assets/images/gallery/ (gN.webp|jpg|jpeg|png, N = digits) this writes
# src/_data/galleryDims.json:
#
#   "g3": { "full": [width, height], "thumb": [width, height], "tile": "g3-r.webp" }
#
# so the markup carries width/height (no layout shift, and the /gallery/ rows
# can size a tile before it loads) and srcset knows the master's real width.
# "thumb" is the tile the page shows: gN-r.webp (written here), else the
# matching tN.* beside the master, else it is left out; "tile" names that
# file, and client.js points the photo's thumb at it.
#
# With ImageMagick (WebP-enabled) it also writes gN-r.webp next to each master:
# 800px wide at the photo's own ratio, never upscaled, EXIF stripped. A tile
# that exists and is newer than its master is kept, so a re-run only encodes
# what was added or replaced (touch the master, or delete the tile, to force
# one). Pass --dims-only to skip that and only (re)write the JSON. Re-run
# after adding or replacing a photo and commit the output.
#
# Optional tools are detected, never required: without ImageMagick tiles are
# skipped with a message; dimensions come from the first of magick identify,
# sips (macOS) or identify. A photo whose size cannot be read is left out of
# the JSON with a warning (the templates fall back to a 4:3 tile). The script
# never exits non-zero for a missing tool, so a site build never depends on it.
# Plain bash 3.2 (macOS /bin/bash) and POSIX tools only.
set -u

dims_only=0
for arg in "$@"; do
  case "$arg" in
    --dims-only) dims_only=1 ;;
    -h|--help) sed -n '2,25p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "unknown option: $arg (try --dims-only)" >&2; exit 0 ;;
  esac
done

root="$(cd "$(dirname "$0")/.." && pwd)"
img="$root/src/assets/images/gallery"
dims="$root/src/_data/galleryDims.json"

if [ ! -d "$img" ]; then
  echo "skip: no $img (nothing to size)" >&2
  exit 0
fi

# --- tools -------------------------------------------------------------
have() { command -v "$1" >/dev/null 2>&1; }

reader=""
if have magick; then reader="magick"
elif have sips; then reader="sips"
elif have identify; then reader="identify"
fi
if [ -z "$reader" ]; then
  echo "skip: no image tool (ImageMagick or sips) found; galleryDims.json not written" >&2
  exit 0
fi

can_tile=0
if [ "$dims_only" = 0 ]; then
  if have magick && magick -list format 2>/dev/null | grep -q 'WEBP'; then
    can_tile=1
  else
    echo "note: ImageMagick with WebP not found; skipping -r.webp tiles (sizes only)" >&2
  fi
fi

# "W H" of a file, or nothing when it cannot be read.
size_of() {
  case "$reader" in
    magick) magick identify -format '%w %h' "$1[0]" 2>/dev/null ;;
    identify) identify -format '%w %h' "$1[0]" 2>/dev/null ;;
    sips)
      w="$(sips -g pixelWidth "$1" 2>/dev/null | awk '/pixelWidth/ {print $2}')"
      h="$(sips -g pixelHeight "$1" 2>/dev/null | awk '/pixelHeight/ {print $2}')"
      [ -n "$w" ] && [ -n "$h" ] && echo "$w $h"
      ;;
  esac
}

# --- masters -----------------------------------------------------------
tmp="$(mktemp "${TMPDIR:-/tmp}/galleryDims.XXXXXX")" || exit 0
trap 'rm -f "$tmp"' EXIT

count=0
skipped=0
tiles_encoded=0
tiles_current=0
printf '{\n' > "$tmp"
first=1
# Numeric order (g2 before g10), whatever the extension.
for full in $(ls "$img" 2>/dev/null | grep -E '^g[0-9]+\.(webp|jpe?g|png)$' | sort -t g -k 2 -n); do
  full="$img/$full"
  name="$(basename "$full")"; name="${name%.*}"
  num="${name#g}"

  tile=""
  if [ "$can_tile" = 1 ]; then
    tile="$img/$name-r.webp"
    if [ -s "$tile" ] && [ "$tile" -nt "$full" ]; then
      tiles_current=$((tiles_current + 1))
    else
      magick "$full" -strip -resize '800x>' -quality 78 -define webp:method=6 "$tile" 2>/dev/null || {
        echo "warn: could not write $name-r.webp" >&2
        tile=""
      }
      [ -z "$tile" ] || tiles_encoded=$((tiles_encoded + 1))
    fi
  fi
  [ -z "$tile" ] && [ -f "$img/$name-r.webp" ] && tile="$img/$name-r.webp"
  if [ -z "$tile" ]; then
    for cand in "$img"/t"$num".*; do
      [ -f "$cand" ] && { tile="$cand"; break; }
    done
  fi

  fsize="$(size_of "$full")"
  if [ -z "$fsize" ]; then
    echo "warn: could not read the size of $(basename "$full"); left out of galleryDims.json" >&2
    skipped=$((skipped + 1))
    continue
  fi
  entry="$(printf '"full": [%s, %s]' ${fsize})"
  if [ -n "$tile" ]; then
    tsize="$(size_of "$tile")"
    [ -n "$tsize" ] && entry="$entry$(printf ', "thumb": [%s, %s], "tile": "%s"' ${tsize} "$(basename "$tile")")"
  fi

  [ "$first" = 1 ] || printf ',\n' >> "$tmp"
  first=0
  count=$((count + 1))
  printf '  "%s": { %s }' "$name" "$entry" >> "$tmp"
done
printf '\n}\n' >> "$tmp"

if [ "$count" = 0 ]; then
  echo "skip: no gN masters in $img; galleryDims.json not written" >&2
  exit 0
fi

mkdir -p "$(dirname "$dims")"
cp "$tmp" "$dims"
note=""
[ "$skipped" = 0 ] || note=" ($skipped unreadable, left out)"
echo "wrote $count entries to ${dims#$root/}$note"
[ "$can_tile" = 0 ] || echo "tiles: $tiles_encoded encoded, $tiles_current already newer than their master"
exit 0
