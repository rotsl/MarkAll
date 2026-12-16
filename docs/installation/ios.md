<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# iOS and iPadOS installation

The iOS release workflow produces an **unsigned IPA**, available as a
[direct download](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-iOS.ipa).
An unsigned IPA cannot be installed directly on an ordinary iPhone or iPad.
You must sign it with your own Apple Developer credentials and a provisioning
profile that matches your device, then install it through Xcode or a compatible
device-management tool.

For signing instructions, see
[iOS user-controlled signing](ios-signing.md).

## System requirements

- iOS 17 or iPadOS 17 or later.
- arm64 device (iPhone or iPad).
- An Apple ID (free works for personal-team signing; a paid Apple Developer
  membership is required for distribution outside your own devices).

## What is in the IPA

The IPA archive contains:

- `Payload/MarkAll.app` — the application bundle built for arm64 physical
  devices.
- `LICENSE`, `NOTICE`, `THIRD_PARTY_NOTICES.md` — licence and attribution
  files.

You can inspect the contents without installing:

```sh
unzip -l MarkAll-0.1.0-iOS-unsigned.ipa
```

## Verify the checksum

```sh
shasum -a 256 -c MarkAll-0.1.0-iOS-SHA256SUMS.txt
```

## Limitations of unsigned builds

- You cannot push notifications or use iCloud entitlements without a paid
  membership and the corresponding entitlements.
- The application must be re-signed and reinstalled every 7 days when signed
  with a free personal team, or every 12 months with a paid membership.
- MarkAll does not implement its own cloud backend. iCloud Drive may be used
  only through explicitly selected native filesystem locations.
