#!/usr/bin/env bash
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
#
# Builds the shared TypeScript renderer and stages its output into the
# native app's Resources directory so it can be loaded by the embedded
# WKWebView. Run this before building the Xcode project.
#
# Usage: scripts/build-renderer.sh

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RENDERER="$ROOT/Renderer"
RESOURCES="$ROOT/Resources/Renderer"

echo "Building the shared renderer in $RENDERER"
cd "$RENDERER"
npm ci
npm run typecheck
npm run build
npm run test:ci

echo "Staging renderer output into $RESOURCES"
rm -rf "$RESOURCES"
mkdir -p "$RESOURCES/dist"
cp "$RENDERER/dist/workspace.js" "$RESOURCES/dist/workspace.js"
cp "$RENDERER/dist/webview.js" "$RESOURCES/dist/webview.js"
cp "$RENDERER/dist/browser-bridge.js" "$RESOURCES/dist/browser-bridge.js"
cp "$RENDERER/renderer.html" "$RESOURCES/renderer.html"
cp "$RENDERER/mathjax-config.js" "$RESOURCES/mathjax-config.js"
mkdir -p "$RESOURCES/vendor"
cp "$RENDERER/vendor/mathjax-tex-svg.js" "$RENDERER/vendor/mermaid.min.js" "$RESOURCES/vendor/"
cp "$ROOT/THIRD_PARTY_NOTICES.md" "$RESOURCES/THIRD_PARTY_NOTICES.md"
mkdir -p "$RESOURCES/LICENSES"
cp -R "$RENDERER/styles" "$RESOURCES/styles"
cp "$ROOT/LICENSES/CC-BY-SA-3.0.txt" "$RESOURCES/LICENSES/"
cp "$ROOT/LICENSES/Apache-2.0.txt" "$ROOT/LICENSES/MIT.txt" "$RESOURCES/LICENSES/"

bash "$ROOT/scripts/stage-examples.sh" "$RESOURCES/Examples"
echo "Done."
