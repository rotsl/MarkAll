#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail
cd "$(dirname "$0")/.."
out="$PWD/local_dist"
mkdir -p "$out"
version="$(awk '/MARKETING_VERSION:/ {gsub(/"/,"",$2); print $2; exit}' App/project.yml)"
name="MarkAll-$version"
bash scripts/build-renderer.sh
(cd App && xcodegen generate)
work="$(mktemp -d "$out/.stage.XXXXXX")"
build() {
  xcodebuild -quiet -project App/MarkAll.xcodeproj -configuration Release \
    -scheme "MarkAll-$1" -destination "generic/platform=$2" \
    -derivedDataPath "$out/.build/$2" CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO \
    CODE_SIGN_IDENTITY='' ONLY_ACTIVE_ARCH=NO "${@:3}"
}
build macOS macOS ARCHS='arm64 x86_64' build
mac="$out/.build/macOS/Build/Products/Release/MarkAll.app"
for arch in arm64 x86_64; do lipo -archs "$mac/Contents/MacOS/MarkAll" | grep -w "$arch"; done
build iOS iOS -archivePath "$work/MarkAll.xcarchive" ARCHS=arm64 archive
build iOS 'iOS Simulator' ARCHS=arm64 build
sim="$out/.build/iOS Simulator/Build/Products/Release-iphonesimulator/MarkAll.app"
device="$work/MarkAll.xcarchive/Products/Applications/MarkAll.app"
for app in "$sim" "$device" "$mac/Contents/Resources"; do
  test -s "$app/Renderer/dist/browser-bridge.js"
  test -s "$app/Renderer/dist/workspace.js"
  test -s "$app/Renderer/styles/apa.csl"
  test -s "$app/Renderer/Templates/article.ma"
  bash scripts/stage-examples.sh --verify "$app/Renderer/Examples"
done
for bundle in "$device" "$sim" "$mac/Contents"; do
  test -s "$bundle/PlugIns/MarkAllWidget.appex/Info.plist" || test -s "$bundle/PlugIns/MarkAllWidget.appex/Contents/Info.plist"
done
for assets in "$device" "$sim" "$mac/Contents/Resources"; do
  test -s "$assets/Metadata.appintents/extract.actionsdata"
done
mkdir "$work/mac" "$work/Payload"
ditto "$mac" "$work/mac/MarkAll.app"
ditto "$device" "$work/Payload/MarkAll.app"
cp LICENSE NOTICE THIRD_PARTY_NOTICES.md "$work/mac/"
cp "$mac/Contents/Resources/AppIcon.icns" "$work/mac/.VolumeIcon.icns"
ln -s /Applications "$work/mac/Applications"
(cd "$work" && COPYFILE_DISABLE=1 zip -qry "$name-iOS-unsigned.ipa" Payload)
ditto -c -k --keepParent "$work/MarkAll.xcarchive" "$work/$name-iOS-unsigned.xcarchive.zip"
ditto -c -k --keepParent "$sim" "$work/$name-iOS-Simulator-arm64.zip"
(cd "$work/mac" && COPYFILE_DISABLE=1 zip -qry "../$name-macOS-universal.zip" MarkAll.app LICENSE NOTICE THIRD_PARTY_NOTICES.md)
bash scripts/create-macos-dmg.sh "$work/mac" "MarkAll $version" "$work/$name-macOS-universal.dmg"
hdiutil verify "$work/$name-macOS-universal.dmg"
for package in "$work/$name-"*.zip "$work/$name-"*.ipa; do unzip -tq "$package"; done
(cd "$work" && shasum -a 256 "$name-"*.{ipa,dmg,zip} > "$name-SHA256SUMS.txt")
mv "$work/$name-"* "$out/"
printf 'Packages saved to %s\n' "$out"
