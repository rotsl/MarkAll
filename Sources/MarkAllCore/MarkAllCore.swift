// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Foundation

/// Native helpers that complement the shared TypeScript engine. The bulk
/// of the document logic lives in `Renderer/`; this module holds the thin
/// Swift utilities the native shell needs that are awkward to express in
/// the WebKit bridge.
public enum MarkAllCore {
    /// The current MarkAll format version.
    public static let formatVersion = "1.0"

    /// The application version.
    public static let appVersion = "0.2.0"

    /// The bundle identifier.
    public static let bundleIdentifier = "com.rotsl.markall"

    /// Returns true if the given byte slice looks like a MarkAll document
    /// (i.e. its front matter declares a `markall:` field). Used to claim
    /// `.ma` files without colliding with Autodesk Maya.
    ///
    /// The check inspects only the YAML front matter (between the opening
    /// and closing `---` lines) so a `markall:` mention in the body does
    /// not produce a false positive. Both LF and CRLF line endings are
    /// accepted.
    public static func isMarkAllDocument(_ data: Data) -> Bool {
        guard let text = String(data: data, encoding: .utf8) else { return false }
        // Normalise CRLF to LF for the check.
        let normalised = text.replacingOccurrences(of: "\r\n", with: "\n")
        guard normalised.hasPrefix("---\n") else { return false }
        // Find the closing `---` of the front matter.
        let afterOpen = normalised.index(normalised.startIndex, offsetBy: 4)
        guard let closeRange = normalised.range(of: "\n---\n", range: afterOpen..<normalised.endIndex) else {
            // Front matter never closes; treat as not a MarkAll document.
            return false
        }
        let frontMatter = normalised[afterOpen..<closeRange.lowerBound]
        // A line starting with `markall:` (optional whitespace) declares the
        // format version.
        for line in frontMatter.split(separator: "\n") {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            if trimmed.hasPrefix("markall:") { return true }
        }
        return false
    }
}
