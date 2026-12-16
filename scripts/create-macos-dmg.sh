#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
#
# Create a compressed disk image with the app icon as its mounted volume icon.
# Usage: bash scripts/create-macos-dmg.sh <staging-directory> <volume-name> <output.dmg>

set -euo pipefail

if [ "$#" -ne 3 ]; then
  echo "Usage: $0 <staging-directory> <volume-name> <output.dmg>" >&2
  exit 2
fi

stage="$1"
volume="$2"
output="$3"
if [ ! -f "$stage/.VolumeIcon.icns" ]; then
  echo "Missing volume icon: $stage/.VolumeIcon.icns" >&2
  exit 1
fi
if [ -e "$output" ]; then
  echo "Refusing to overwrite: $output" >&2
  exit 1
fi

workdir="$(mktemp -d "${TMPDIR:-/tmp}/markall-dmg.XXXXXX")"
mountpoint="$workdir/mount"
image="$workdir/staging.dmg"
mkdir "$mountpoint"
mounted=0
cleanup() {
  if [ "$mounted" -eq 1 ]; then hdiutil detach "$mountpoint" || return 1; fi
  rm -f "$image"
  rmdir "$mountpoint" "$workdir"
}
trap cleanup EXIT

hdiutil create -volname "$volume" -srcfolder "$stage" -format UDRW "$image"
hdiutil attach -nobrowse -mountpoint "$mountpoint" "$image"
mounted=1
xcrun SetFile -a C "$mountpoint"
if [ "$(xcrun GetFileInfo -aC "$mountpoint")" != "1" ]; then
  echo "Could not set the mounted volume icon." >&2
  exit 1
fi
hdiutil detach "$mountpoint"
mounted=0
hdiutil convert "$image" -format UDZO -o "$output"
