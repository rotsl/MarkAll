<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# macOS installation

The macOS release workflow packages a universal `.dmg` and `.zip` archive.
Download the [universal DMG](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-macOS.dmg)
directly from this site. The workflow also produces a ZIP archive. Both
archives contain the same unsigned application bundle. The DMG is the
recommended download for end users; the ZIP is convenient for automation.

The application is built as a universal binary that runs natively on Apple
Silicon and Intel Macs. It is **unsigned** and **not notarised**, so
Gatekeeper may block it on first launch. You can sign it with your own Apple
Developer identity or remove the quarantine attribute after verifying the
download.

## Option A: sign with your own Apple Developer identity

Follow the [macOS user-controlled signing guide](macos-signing.md) to attach
a Developer ID Application certificate to the bundle. After signing, you can
run the application without Gatekeeper warnings.

## Option B: run the unsigned bundle

To run the unsigned bundle once, remove the quarantine attribute:

```sh
xattr -dr com.apple.quarantine /Applications/MarkAll.app
```

You will be prompted to allow MarkAll to access folders you open through the
native file picker. Grant access only to the folders you intend to edit.

## Verify the checksum

```sh
shasum -a 256 -c MarkAll-macOS-SHA256SUMS.txt
```

## System requirements

- macOS 14 (Sonoma) or later.
- Apple Silicon or Intel.
- Approximately 120 MB of disk space for the application bundle.

## Rust and Homebrew for Apple silicon

[MarkAll Rust](https://github.com/rotsl/MarkAll/tree/main/Rust) runs on M-series Macs with macOS 14 or later.
Its native AppKit editor opens the source and preview side by side. Choose
**Example** and move the slider to see the decay curve and half-life change.
Rust calculates the results locally on the CPU.

![MarkAll Rust showing a wave interference plot and sliders for the live model](../assets/screenshots/rust.png)

### Cargo

The Rust package is `markall-macos`. With Rust 1.85 or later and the Xcode
Command Line Tools installed, run these commands in Terminal.

```sh
git -c init.defaultObjectFormat=sha256 clone --single-branch --branch main --depth 1 https://github.com/rotsl/MarkAll.git
cargo install --locked --path MarkAll/Rust
markall-macos ~/Research
```

### Homebrew

The [rotsl tap](https://github.com/rotsl/homebrew-tap) defines two packages
for the same editor.

| Package | Opens from |
| --- | --- |
| [`rotsl/tap/markall-rust`](https://github.com/rotsl/homebrew-tap/blob/main/Casks/markall-rust.rb) · App cask | Finder as **MarkAll Rust.app** |
| [`rotsl/tap/markall-macos`](https://github.com/rotsl/homebrew-tap/blob/main/Formula/markall-macos.rb) · Formula | Terminal with `markall-macos` |

Use the Swift app for citations, diagrams, media and the full set of export formats.

## Uninstall

Drag `MarkAll.app` from `/Applications` to the Trash. MarkAll stores user
preferences in macOS's sandboxed app storage and workspace indexes in a
`.markall/` directory next to your documents. Remove those for a clean
uninstall.
