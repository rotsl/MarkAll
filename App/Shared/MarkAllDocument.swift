// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Foundation
import SwiftUI
import UniformTypeIdentifiers

/// The native document type for MarkAll `.ma` files.
extension UTType {
    /// MarkAll document. The identifier is distinct from Autodesk Maya's
    /// `.ma` so the two do not collide; MarkAll uses content detection to
    /// claim a `.ma` file only when its front matter declares `markall:`.
    static let markdownText = UTType(importedAs: "net.daringfireball.markdown", conformingTo: .plainText)
    static let markwhen = UTType(exportedAs: "com.rotsl.markall.markwhen", conformingTo: .plainText)
    static let markall = UTType(exportedAs: "com.rotsl.markall.document")
}

/// A MarkAll document. The canonical source is plain UTF-8 text; the
/// application loads it into a `MarkAllDocument` and renders it through the
/// shared TypeScript engine via a WebKit bridge.
struct MarkAllDocument: FileDocument {
    static var readableContentTypes: [UTType] {
        // MarkAll documents, plus ordinary Markdown and Markwhen, which are
        // valid MarkAll input.
        return [.markall, .markdownText, .markwhen]
    }

    static var writableContentTypes: [UTType] { readableContentTypes }

    var source: String

    init(initialSource: String = "") {
        self.source = initialSource
    }

    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents,
              let text = String(data: data, encoding: .utf8) else {
            throw CocoaError(.fileReadInapplicableStringEncoding)
        }
        // MarkAll documents are UTF-8. We preserve the original bytes by
        // keeping the decoded string and re-encoding on save.
        self.source = text
    }

    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        let data = source.data(using: .utf8) ?? Data()
        return FileWrapper(regularFileWithContents: data)
    }
}
