#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)/Examples"
if [[ $1 == --verify ]]; then
  while IFS= read -r name; do
    case "$name" in ""|\#*) continue ;; esac
    cmp "$root/$name" "$2/$name"
  done < "$root/catalog.txt"
  exit 0
fi
dest="$1"
zipfile=""
if [[ "$dest" == *.zip ]]; then
  mkdir -p "$(dirname "$dest")"
  zipfile="$(cd "$(dirname "$dest")" && pwd)/$(basename "$dest")"
  stage=$(mktemp -d)
  dest="$stage/MarkAll Examples"
fi
mkdir -p "$dest/assets" "$dest/Templates"
while IFS= read -r name; do
  case "$name" in
    ""|\#*) continue ;;
    /*|.*|*..*|*/.*) echo "Invalid example path" >&2; exit 1 ;;
  esac
  [[ -f "$root/$name" && ! -L "$root/$name" && ! -L "$root/assets" && ! -L "$root/Templates" ]]
  cat "$root/$name" > "$dest/$name"
done < "$root/catalog.txt"
if [[ -n "$zipfile" ]]; then
  (cd "$stage" && COPYFILE_DISABLE=1 zip -Xqr examples.zip "MarkAll Examples")
  mv "$stage/examples.zip" "$zipfile"
fi
