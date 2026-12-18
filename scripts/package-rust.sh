#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail
cd "$(dirname "$0")/.."
export MACOSX_DEPLOYMENT_TARGET=14.0
export CARGO_TARGET_DIR="$PWD/local_dist/rust-target"
mkdir -p local_dist
stage=$(mktemp -d "$PWD/local_dist/.rust.XXXXXX")
version=$(awk -F'"' '/^version = / {print $2; exit}' Rust/Cargo.toml)
name="markall-macos-$version"
app="$stage/MarkAll Rust.app"
res="$app/Contents/Resources"
mkdir -p "$res/licenses" "$app/Contents/MacOS" "$stage/AppIcon.iconset"
(
  cd Rust
  cargo test --locked
  cargo build --locked --release
  cargo package --locked --allow-dirty
  cargo metadata --locked --format-version=1 > "$stage/deps.json"
)
cp "$CARGO_TARGET_DIR/release/markall-macos" "$app/Contents/MacOS/"
cp "$CARGO_TARGET_DIR/package/$name.crate" "$stage/"
cp Rust/{LICENSE,NOTICE,README.md} "$res/"
"$app/Contents/MacOS/markall-macos" --examples "$res/Examples"
bash scripts/stage-examples.sh --verify "$res/Examples"
cp App/macOS/Assets.xcassets/AppIcon.appiconset/*.png "$stage/AppIcon.iconset/"
iconutil -c icns "$stage/AppIcon.iconset" -o "$res/AppIcon.icns"
.venv/bin/python -B - "$stage" "$version" <<'PYMETA'
from pathlib import Path
import json,plistlib,shutil,sys
stage=Path(sys.argv[1])
contents=stage/"MarkAll Rust.app/Contents"
meta=dict(CFBundleName="MarkAll Rust",CFBundleExecutable="markall-macos",
          CFBundleIdentifier="com.rotsl.markall.rust",CFBundleIconFile="AppIcon",
          CFBundleShortVersionString=sys.argv[2],CFBundleVersion="2",
          CFBundlePackageType="APPL",NSHighResolutionCapable=True,
          LSMinimumSystemVersion="14.0",NSPrincipalClass="NSApplication",
          CFBundleDocumentTypes=[dict(CFBundleTypeName="MarkAll text",CFBundleTypeRole="Editor",
            LSHandlerRank="Alternate",CFBundleTypeExtensions=["ma","md","mw","markdown","txt"])])
document_types=plistlib.loads(Path("App/macOS/Info.plist").read_bytes())
for key in ("CFBundleDocumentTypes","UTExportedTypeDeclarations","UTImportedTypeDeclarations"):
    if key in document_types:
        meta[key]=document_types[key]
(contents/"Info.plist").write_bytes(plistlib.dumps(meta))
licenses=contents/"Resources/licenses"
notices=[]
for pkg in json.loads((stage/"deps.json").read_text())["packages"]:
    if not pkg["source"]: continue
    title=pkg["name"]+"-"+pkg["version"]
    notices.append(f'{title}  {pkg["license"]}  {pkg["repository"]}')
    origin=Path(pkg["manifest_path"]).parent
    for f in origin.glob("LICENSE*"):
        if f.is_file(): shutil.copy2(f,licenses/(title+"-"+f.name))
(licenses/"DEPENDENCIES").write_text("\n".join(notices)+"\n")
PYMETA
codesign --force --sign - "$app"
codesign --verify --strict "$app"
"$app/Contents/MacOS/markall-macos" --version
(
  cd "$stage"
  ditto -c -k --keepParent "MarkAll Rust.app" "$name-arm64.zip"
  mkdir -p cli/bin
  cp "MarkAll Rust.app/Contents/MacOS/markall-macos" cli/bin/
  cp -R "MarkAll Rust.app/Contents/Resources/"{LICENSE,NOTICE,licenses} cli/
  cp -R "$res/Examples" cli/
  COPYFILE_DISABLE=1 tar -czf "$name-arm64.tar.gz" -C cli bin LICENSE NOTICE licenses Examples
  shasum -a 256 "$name.crate" "$name-arm64.zip" "$name-arm64.tar.gz" > "$name-SHA256SUMS.txt"
)
out="$PWD/local_dist/MarkAll Rust.app"
if [[ -e "$out" ]]; then mv "$out" "$stage/previous.app"; fi
mv "$app" "$stage/$name"* local_dist/
