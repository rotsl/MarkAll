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

# Only serve published Cargo and Homebrew assets for this version.
rust="markall-macos-$version"
tag="markall-macos-v$version"
base="https://github.com/rotsl/homebrew-tap/releases/download/$tag"
get() {
  curl --fail --silent --show-error --location --retry 3 --proto '=https' \
    --user-agent 'MarkAll (https://github.com/rotsl/MarkAll)' "$1"
}
fetch() {
  [[ $3 =~ ^[0-9a-f]{64}$ ]] || { echo "Missing SHA-256 for $2" >&2; exit 1; }
  get "$1" > "$dest/$2"
  (cd "$dest" && printf '%s  %s\n' "$3" "$2" | shasum -a 256 -c -)
}
checksum=$(get "https://crates.io/api/v1/crates/markall-macos/$version" |
  jq -er --arg v "$version" '.version | select(.num == $v and .yanked == false) | .checksum')
fetch "https://static.crates.io/crates/markall-macos/$rust.crate" "$rust.crate" "$checksum"
release=$(get "https://api.github.com/repos/rotsl/homebrew-tap/releases/tags/$tag")
for archive in "$rust-arm64.zip" "$rust-arm64.tar.gz"; do
  checksum=$(jq -er --arg file "$archive" \
    'select(.draft == false and .prerelease == false) | .assets[] | select(.name == $file) | .digest | sub("^sha256:";"")' <<< "$release")
  fetch "$base/$archive" "$archive" "$checksum"
done
(
  cd "$dest"
  shasum -a 256 MarkAll-macOS.dmg > MarkAll-macOS-SHA256SUMS.txt
  shasum -a 256 MarkAll-iOS.ipa > MarkAll-iOS-SHA256SUMS.txt
  shasum -a 256 MarkAll-*.zip MarkAll-macOS.dmg MarkAll-iOS.ipa "$rust"* > SHA256SUMS.txt
  shasum -a 256 -c SHA256SUMS.txt
)
