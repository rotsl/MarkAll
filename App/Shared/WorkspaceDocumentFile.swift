// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Foundation

/// Serialize autosaves with navigation and refuse to overwrite external edits.
actor WorkspaceDocumentFile {
    private let url: URL
    private var saved: Data?

    init(url: URL) { self.url = url }

    func read() throws -> String {
        var error: NSError?
        var result: Result<Data, Error>?
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &error) { file in
            result = Result { try Data(contentsOf: file) }
        }
        if let error { throw error }
        guard let bytes = try result?.get(), let text = String(data: bytes, encoding: .utf8)
        else { throw CocoaError(.fileReadInapplicableStringEncoding) }
        saved = bytes
        return text
    }

    func write(_ source: String) throws {
        let bytes = Data(source.utf8)
        guard bytes != saved else { return }
        let snapshot = saved
        var error: NSError?
        var result: Result<Void, Error>?
        NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &error) { file in
            result = Result {
                guard file.resolvingSymlinksInPath() == file, try Data(contentsOf: file) == snapshot else {
                    throw NSError(domain: NSCocoaErrorDomain, code: NSFileWriteFileExistsError,
                        userInfo: [NSLocalizedDescriptionKey: "\(file.lastPathComponent) changed on disk. Export a copy to keep your edits before closing."])
                }
                try bytes.write(to: file, options: .atomic)
            }
        }
        if let error { throw error }
        guard let result else { throw CocoaError(.fileWriteUnknown) }
        try result.get()
        saved = bytes
    }
}
