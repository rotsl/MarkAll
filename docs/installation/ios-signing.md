<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# iOS user-controlled signing

MarkAll release IPAs are unsigned. To install MarkAll on your own iPhone or
iPad, sign it with your Apple Developer credentials and a provisioning
profile that includes your device.

## Option A: free personal team (7-day signing)

A free Apple ID can sign apps for your own devices, valid for 7 days. You
need a Mac with Xcode.

1. Open Xcode → Settings → Accounts, add your Apple ID.
2. Open the Xcode archive you downloaded
   (`MarkAll-0.1.0-iOS-unsigned.xcarchive.zip`), or re-archive the project
   from source.
3. In the Organizer, choose your archive and click **Distribute App →
   Custom → Debug**. Select your personal team.
4. Connect your device. Xcode installs the signed IPA.

The application expires after 7 days. Re-sign and reinstall to continue
using it.

## Option B: paid Apple Developer membership

With a paid membership you can sign for distribution to your own devices for
up to 12 months, and you can use entitlements such as iCloud.

1. Create an App ID with the bundle identifier `com.rotsl.markall` (or your
   own reverse-DNS identifier) in the Apple Developer portal.
2. Create a provisioning profile that includes your device and the App ID.
3. Download the profile and install it in Xcode.
4. In Xcode, sign the archive with your development certificate and the
   profile, then install on your device.

## Option C: command-line signing

For automation, use `codesign` directly:

```sh
unzip MarkAll-0.1.0-iOS-unsigned.ipa -d ipa
codesign --force --sign "iPhone Developer: Your Name (TEAMID)" \
  --entitlements MarkAll.entitlements \
  --frameworks ipa/Payload/MarkAll.app/Frameworks \
  ipa/Payload/MarkAll.app
cd ipa && zip -r ../MarkAll-signed.ipa Payload
```

Install the signed IPA with `xcrun devicectl` (Xcode 15+) or `ios-deploy`.

## Entitlements

A minimal entitlements file (`MarkAll.entitlements`):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.app-sandbox</key>
  <true/>
  <key>com.apple.developer.icloud-container-identifiers</key>
  <array/>
</dict>
</plist>
```

Adjust entitlements to match what your provisioning profile allows.

## Troubleshooting

- **"This app cannot be installed because its integrity could not be
  verified"** — the provisioning profile does not include your device, or
  the bundle identifier does not match the profile.
- **App expires after 7 days** — you are using a free personal team. Switch
  to a paid membership for 12-month signing.
- **`devicectl` cannot see the device** — confirm the device is unlocked,
  trusted, and on the same Wi-Fi network, or connect it with a USB cable.
