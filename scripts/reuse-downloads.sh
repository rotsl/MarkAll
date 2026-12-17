#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

mkdir -p "$1"
cd "$1"
fetch() {
  curl --fail --silent --show-error --retry 3 \
    "https://rotsl.automatorpi.uk/MarkAll/downloads/$1" -o "$1"
}

fetch SHA256SUMS.txt
while read -r digest file; do
  [[ $digest =~ ^[[:xdigit:]]{64}$ && $file =~ ^[Mm]ark[Aa]ll-[a-zA-Z0-9._-]+$ ]] || exit 1
  fetch "$file"
done < SHA256SUMS.txt
shasum -a 256 -c SHA256SUMS.txt
for file in MarkAll-macOS.dmg MarkAll-macOS.zip MarkAll-iOS.ipa MarkAll-iOS.xcarchive.zip \
  MarkAll-iOS-Simulator-arm64.zip MarkAll-Examples.zip markall-macos-0.1.0-arm64.zip \
  markall-macos-0.1.0-arm64.tar.gz markall-macos-0.1.0.crate; do
  test -s "$file"
done
shasum -a 256 MarkAll-macOS.dmg > MarkAll-macOS-SHA256SUMS.txt
shasum -a 256 MarkAll-iOS.ipa > MarkAll-iOS-SHA256SUMS.txt
