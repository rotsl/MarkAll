#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

version=$(awk -F'"' '/MARKETING_VERSION:/ {print $2; exit}' App/project.yml)
rust="markall-macos-$version"
mkdir -p "$1"
cd "$1"
fetch() {
  curl --fail --silent --show-error --retry 3 \
    "https://rotsl.automatorpi.uk/MarkAll/downloads/$1" -o "$1"
}

fetch SHA256SUMS.txt
grep -Fq "  $rust.crate" SHA256SUMS.txt || exit 1
while read -r digest file; do
  [[ $digest =~ ^[[:xdigit:]]{64}$ && $file =~ ^[Mm]ark[Aa]ll-[a-zA-Z0-9._-]+$ ]] || exit 1
  fetch "$file"
done < SHA256SUMS.txt
shasum -a 256 -c SHA256SUMS.txt
for file in MarkAll-macOS.dmg MarkAll-macOS.zip MarkAll-iOS.ipa MarkAll-iOS.xcarchive.zip \
  MarkAll-iOS-Simulator-arm64.zip MarkAll-Examples.zip "$rust"-arm64.zip \
  "$rust"-arm64.tar.gz "$rust".crate; do
  test -s "$file"
done
shasum -a 256 MarkAll-macOS.dmg > MarkAll-macOS-SHA256SUMS.txt
shasum -a 256 MarkAll-iOS.ipa > MarkAll-iOS-SHA256SUMS.txt
