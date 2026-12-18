<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# MarkAll 0.2.0 for iPhone and iPad

## Install on a device

[Download the IPA](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-iOS.ipa) for iOS or iPadOS 17 or later. This package is unsigned. Follow the [signing guide](ios-signing.md) for the app and widget.

## Open a simulated device

The [simulator ZIP](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-iOS-Simulator-arm64.zip) runs on an Apple silicon Mac. In Xcode 27, open **Xcode → Open Developer Tool → Device Hub** and select a simulated iPhone or iPad. Drag the extracted MarkAll app onto the simulated device. The IPA is for a physical device.

## Run a shortcut

Open a document and tap **⌘** in the toolbar. Scroll the toolbar sideways if necessary. Touch and hold the button for its context menu. Choose **Run Shortcut**, enter its name and confirm **Send text**. Touch and hold a file in the workspace to share its saved copy.

## Add a widget

Touch and hold an empty area of the Home Screen. Choose **Edit → Add Widget**, search for **MarkAll** and choose a size. See [Shortcuts and widgets](../automation.md) for a worked example.
