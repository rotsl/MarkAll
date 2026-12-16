// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI

/// The iOS and iPadOS application entry point. The macOS entry point lives
/// in `MarkAllApp.swift`; this file is compiled only for iOS targets.
@main
struct MarkAllIOSApp: App {
    @StateObject private var workspace = WorkspaceStore()

    var body: some Scene {
        DocumentGroup(newDocument: MarkAllDocument()) { configuration in
            DocumentWindow(document: configuration.$document, fileURL: configuration.fileURL)
                .environmentObject(workspace)
        }
    }
}
