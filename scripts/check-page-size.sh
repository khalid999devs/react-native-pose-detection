#!/usr/bin/env bash
# Google Play refuses an app whose 64-bit libraries cannot run on 16 KB memory pages.
# usage: scripts/check-page-size.sh <app.apk> [page size in bytes]
set -euo pipefail

apk=$1
page_size=${2:-16384}
readelf=${READELF:-readelf}
unpacked=$(mktemp -d)
trap 'rm -rf "$unpacked"' EXIT

unzip -qo "$apk" 'lib/*' -d "$unpacked"

checked=0
failed=0
for library in "$unpacked"/lib/arm64-v8a/*.so "$unpacked"/lib/x86_64/*.so; do
  [ -f "$library" ] || continue
  checked=$((checked + 1))
  smallest=$("$readelf" -lW "$library" | awk '$1 == "LOAD" { print $NF }' | while read -r alignment; do
    echo $((alignment))
  done | sort -n | head -1)
  if [ "${smallest:-0}" -lt "$page_size" ]; then
    echo "::error::${library#"$unpacked"/} is aligned to ${smallest:-no} bytes, below $page_size"
    failed=1
  fi
done

[ "$checked" -gt 0 ] || { echo "::error::no 64-bit library in $apk"; exit 1; }
[ "$failed" -eq 0 ] || exit 1
echo "$checked libraries run on pages of $page_size bytes"
