<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# macOS user-controlled signing

MarkAll release binaries are unsigned. To run MarkAll without Gatekeeper
warnings, sign it with your own Apple Developer Application certificate.
You need a paid Apple Developer membership (USD 99/year) and a Developer ID
Application certificate installed in your keychain.

## 1. Confirm your certificate

Open Keychain Access and confirm that a "Developer ID Application:
Your Name (TEAMID)" certificate is present. The corresponding private key
must also be in your login keychain.

```sh
security find-identity -p codesigning -v
```

The output should list `Developer ID Application: ...`.

## 2. Sign the application bundle

Mount the DMG, copy `MarkAll.app` to a writable location, and sign it:

```sh
hdiutil attach MarkAll-0.1.0-macOS-universal.dmg
cp -R "/Volumes/MarkAll 0.1.0/MarkAll.app" ~/Desktop/
hdiutil detach "/Volumes/MarkAll 0.1.0"

codesign --force --deep --options runtime \
  --sign "Developer ID Application: Your Name (TEAMID)" \
  ~/Desktop/MarkAll.app
```

Replace the identity string with the exact output of
`security find-identity` above.

## 3. Submit for notarisation (optional)

Notarisation is what makes Gatekeeper accept the application silently.
Without it, the first launch still prompts the user but the prompt becomes
"MarkAll was checked for malicious software and none was detected."

```sh
xcrun notarytool submit ~/Desktop/MarkAll.app.zip \
  --apple-id you@example.com \
  --team-id TEAMID \
  --password app-specific-password \
  --wait

xcrun stapler staple ~/Desktop/MarkAll.app
```

`app-specific-password` is created in your Apple ID account page. See
[Apple's notarisation documentation](https://developer.apple.com/documentation/security/notarizing_macos_software_before_distribution)
for current details.

## 4. Verify

```sh
codesign --verify --verbose=4 ~/Desktop/MarkAll.app
spctl --assess --type execute --verbose ~/Desktop/MarkAll.app
```

Both commands should succeed. Copy the signed bundle to `/Applications`.

## Troubleshooting

- **"code failed to satisfy specified code requirement"** — the identity
  string did not match exactly. Re-run `security find-identity` and copy the
  full string.
- **"resource fork, Finder information, or similar detritus"** — run
  `xattr -cr ~/Desktop/MarkAll.app` before signing.
- **Staple fails** — notarisation may still be in progress. Wait and retry.
