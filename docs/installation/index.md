<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Installation

MarkAll runs on macOS, iPadOS, and iOS. Download the
[macOS DMG](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-macOS.dmg)
or [iPhone/iPad IPA](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-iOS.ipa)
directly from this site. Both packages are unsigned and must be signed with
your own Apple Developer credentials before installation.

Choose your platform:

- [macOS installation](macos.md) and [macOS user-controlled signing](macos-signing.md)
- [iOS and iPadOS installation](ios.md) and [iOS user-controlled signing](ios-signing.md)

## Build from source

To build MarkAll from source you need:

- macOS 14 or later.
- Xcode 16.1 or later.
- XcodeGen (install with `brew install xcodegen`).
- Node.js 24 or later for the renderer build and TypeScript tests.

Clone the repository, build the renderer, generate the Xcode project, and
open it:

```sh
git clone https://github.com/rotsl/MarkAll.git
cd MarkAll
brew install xcodegen
bash scripts/build-renderer.sh
(cd App && xcodegen generate)
open App/MarkAll.xcodeproj
```

In Xcode, select the `MarkAll-macOS` or `MarkAll-iOS` scheme and choose Run.
To run the portable TypeScript tests without Xcode:

```sh
cd Renderer
npm run typecheck
npm run test
```

## Verify a release archive

Every release ships a SHA-256 checksum file. After downloading an archive,
verify it before opening:

```sh
shasum -a 256 -c MarkAll-0.1.0-macOS-SHA256SUMS.txt
```

The checksums are generated from the actual release archives. If a checksum
does not match, do not run the binary.
