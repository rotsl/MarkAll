// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import XCTest
@testable import MarkAllCore

final class MarkAllCoreTests: XCTestCase {
    func testFormatVersion() {
        XCTAssertEqual(MarkAllCore.formatVersion, "1.0")
    }

    func testAppVersion() {
        XCTAssertEqual(MarkAllCore.appVersion, "0.1.0")
    }

    func testIsMarkAllDocumentAcceptsMarkAllFrontMatter() {
        let source = "---\nmarkall: 1.0\ntitle: T\n---\n# H\n"
        XCTAssertTrue(MarkAllCore.isMarkAllDocument(Data(source.utf8)))
    }

    func testIsMarkAllDocumentRejectsPlainMarkdown() {
        let source = "# Hello\n\nPlain Markdown.\n"
        XCTAssertFalse(MarkAllCore.isMarkAllDocument(Data(source.utf8)))
    }

    func testIsMarkAllDocumentIgnoresBodyMentions() {
        let source = "# Notes\n\nThe body mentions markall: 1.0, but has no front matter.\n"
        XCTAssertFalse(MarkAllCore.isMarkAllDocument(Data(source.utf8)))
    }

    func testIsMarkAllDocumentAcceptsCRLFFrontMatter() {
        let source = "---\r\nmarkall: 1.0\r\ntitle: T\r\n---\r\n# H\r\n"
        XCTAssertTrue(MarkAllCore.isMarkAllDocument(Data(source.utf8)))
    }

    func testIsMarkAllDocumentRejectsNonUtf8() {
        let bytes = Data([0xff, 0xfe, 0xfd])
        XCTAssertFalse(MarkAllCore.isMarkAllDocument(bytes))
    }
}
