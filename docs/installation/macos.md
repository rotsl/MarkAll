<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# MarkAll 0.2.0 for Mac

## Universal Mac app

[Download the DMG](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-macOS.dmg) for macOS 14 or later. Open the disk image and drag MarkAll to Applications. Check the [signing guidance](macos-signing.md) if macOS blocks the app.

Open a document. Click or right-click **⌘** in the toolbar to run a shortcut or share text. Right-click a workspace file to share the saved copy. To add a widget, right-click the desktop, choose **Edit Widgets** and search for **MarkAll**. See [Shortcuts and widgets](../automation.md#run-an-apple-shortcut).

## Rust and Homebrew for Apple silicon

Choose the [Rust app ZIP](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.2.0-arm64.zip) or install one of the [Homebrew packages](https://github.com/rotsl/homebrew-tap#markall-for-apple-silicon).

| Package | Command |
| --- | --- |
| Finder app | `brew install --cask rotsl/tap/markall-rust` |
| Terminal launcher | `brew install rotsl/tap/markall-macos` |

For [Cargo](https://crates.io/crates/markall-macos), install Xcode, Rust 1.85 or later and Node.js 20 or later with npm. Run `cargo install --locked markall-macos --version 0.2.0` and then `markall-macos`.

In the full Rust editor, choose **Notes** to filter the sidebar. Press Shift-Command-P for commands. **Try a live curve** adds an editable sine plot to a blank document. Both Mac editors offer the [optional workspace index](../automation.md).

## Remove the app

Move the app to the Bin. Your workspace stays in place. Keep any skills you created when managing your workspace index.
