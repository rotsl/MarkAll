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
- Build a local search index in a `.markall/` directory next to your
  documents.
- Cache graph data in the same `.markall/` directory.
- Store preferences in macOS's sandboxed app storage or the app's container
  on iOS.

All caches are rebuildable from your source documents. Deleting them causes
no document loss.

## Network access

MarkAll does not make network requests at runtime. The only network
activity is during development (downloading build dependencies) and during
optional external tool integration (Pandoc, LaTeX) that you explicitly
invoke.

## iCloud Drive

An optional system-managed file provider such as iCloud Drive may be used
only through explicitly selected native filesystem locations. MarkAll does
not implement its own cloud backend and does not upload your documents
anywhere on its own.

## Crash reports

MarkAll does not include an external crash-reporting service. If the
application crashes, macOS offers to send a crash report to Apple through
the standard system dialog; that is a system feature, not a MarkAll one.
