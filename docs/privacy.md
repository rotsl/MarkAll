<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Privacy

MarkAll is local-first. Your documents stay on your machine unless you
explicitly move them.

## What MarkAll does not do

- No telemetry.
- No analytics.
- No tracking.
- No advertising.
- No mandatory accounts.
- No cloud APIs.
- No remote rendering.
- No remote fonts.
- No CDN dependencies.
- No cloud-based search.
- No background network requests.
- No automatic document uploads.
- No external crash-reporting services.

## What MarkAll does

- Read and write documents in folders you choose.
- Build the workspace graph locally.
- Store preferences on your device.
- Write a [workspace index](automation.md) on a Mac only when you choose to create it. Filenames can reveal sensitive details. Check the list before you share it.

## What leaves your device

MarkAll never contacts Codex or Claude. When you give an assistant access to a folder, that assistant handles your data under its own settings. Removing the JSON does not revoke access you already granted.

The Shortcuts menu sends the full source to a shortcut when you choose **Send text**. A shortcut can pass it to other apps or services. The quick reference widget reads no documents.

**Fund Me** opens GitHub Sponsors in your browser. Documentation links open the public website.

## iCloud Drive

An optional system-managed file provider such as iCloud Drive may be used
only through explicitly selected native filesystem locations. MarkAll does
not implement its own cloud backend and does not upload your documents
anywhere on its own.

## Crash reports

MarkAll does not include an external crash-reporting service. If the
application crashes, macOS offers to send a crash report to Apple through
the standard system dialog; that is a system feature, not a MarkAll one.

## Documentation website

The footer shows visits to the documentation since counting began. All guides
share one counter. [GoatCounter](https://www.goatcounter.com/help/sessions)
uses your IP address and browser information in memory for up to eight hours
to count repeat visits in a session once. It uses no cookies. The displayed
total can take up to four hours to update.

The website sends GoatCounter the same path (`/MarkAll/`) for every guide.
It omits the page address, query string and referrer. This counter runs only
on the published documentation site. The MarkAll apps contain no analytics.
