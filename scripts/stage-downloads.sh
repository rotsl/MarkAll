#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail
cd "$(dirname "$0")/.."
dest="$1"
mkdir -p "$dest"
version=$(awk -F'"' '/MARKETING_VERSION:/ {print $2; exit}' App/project.yml)
prefix="MarkAll-$version"
(cd local_dist && shasum -a 256 -c "$prefix-SHA256SUMS.txt")
cp "local_dist/$prefix-macOS-universal.dmg" "$dest/MarkAll-macOS.dmg"
cp "local_dist/$prefix-macOS-universal.zip" "$dest/MarkAll-macOS.zip"
cp "local_dist/$prefix-iOS-unsigned.ipa" "$dest/MarkAll-iOS.ipa"
cp "local_dist/$prefix-iOS-unsigned.xcarchive.zip" "$dest/MarkAll-iOS.xcarchive.zip"
cp "local_dist/$prefix-iOS-Simulator-arm64.zip" "$dest/MarkAll-iOS-Simulator-arm64.zip"
bash scripts/stage-examples.sh "$dest/MarkAll-Examples.zip"

# Use the exact archives distributed by the tap and crates.io.
rust=markall-macos-0.1.0
base=https://github.com/rotsl/homebrew-tap/releases/download/markall-macos-v0.1.0
fetch() {
  curl --fail --silent --show-error --location --retry 3 --proto '=https' "$1" -o "$dest/$2"
  (cd "$dest" && printf '%s  %s\n' "$3" "$2" | shasum -a 256 -c -)
}
fetch "$base/$rust-arm64.zip" "$rust-arm64.zip" 7c7255b1f04eafab6093feeff87b7482d9c4fd6798015b9a89bf81eb6975804e
fetch "$base/$rust-arm64.tar.gz" "$rust-arm64.tar.gz" 45ce89a0d6c8c5702bd4e54dabf4cd1a103cc65aa36fd8581bad2f9546b7dc81
fetch "https://static.crates.io/crates/markall-macos/$rust.crate" "$rust.crate" 34c43ee5360c32b4991170c4f2205d28a6102638bf9174b1e28f81a3676051b1
(
  cd "$dest"
  shasum -a 256 MarkAll-macOS.dmg > MarkAll-macOS-SHA256SUMS.txt
  shasum -a 256 MarkAll-iOS.ipa > MarkAll-iOS-SHA256SUMS.txt
  shasum -a 256 MarkAll-*.zip MarkAll-macOS.dmg MarkAll-iOS.ipa "$rust"* > SHA256SUMS.txt
  shasum -a 256 -c SHA256SUMS.txt
)
