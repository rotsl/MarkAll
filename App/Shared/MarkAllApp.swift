// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI

/// The macOS application entry point. On iOS, the entry point is
/// `MarkAllIOSApp` in `App/iOS/`.
#if os(macOS)
@main
struct MarkAllApp: App {
    @FocusedValue(\.accessibleList) private var accessibleList
    @FocusedValue(\.markAllMode) private var mode
    @FocusedValue(\.exportMarkAll) private var export
    @StateObject private var workspace = WorkspaceStore()

    var body: some Scene {
        DocumentGroup(newDocument: MarkAllDocument()) { configuration in
            DocumentWindow(document: configuration.$document, fileURL: configuration.fileURL)
                .environmentObject(workspace)
        }
        .commands {
            CommandGroup(after: .newItem) {
                Button("Open Workspace…") { openWorkspace() }
                    .keyboardShortcut("o", modifiers: [.command, .shift])
            }
            CommandGroup(after: .saveItem) {
                Menu("Export") {
                    ForEach(ExportMenu.formats, id: \.self) { format in
                        Button(ExportMenu.label(format)) { export?(format) }
                    }
                }.disabled(export == nil)
            }
            CommandMenu("Markdown") {
                Button("Bold") { wrap("**", "**") }.keyboardShortcut("b")
                Button("Italic") { wrap("*", "*") }.keyboardShortcut("i")
                Button("Link") { wrap("[", "](url)") }.keyboardShortcut("k", modifiers: [.command,.shift])
                Button("Code Block") { wrap("~~~\n", "\n~~~") }.keyboardShortcut("c", modifiers: [.command,.option])
                Button("Math Block") { wrap("$$\n", "\n$$") }.keyboardShortcut("m", modifiers: [.command,.option])
                Button("Comment") { wrap("<!-- ", " -->") }.keyboardShortcut("/")
            }
            CommandMenu("View") {
                Button("Accessible Lists") { accessibleList?.wrappedValue=true }
                    .keyboardShortcut("0",modifiers:[.option,.command])
                Button("Search Workspace") { mode?.wrappedValue = .graph }
                    .keyboardShortcut("f", modifiers: [.command,.shift])

                ForEach(DocumentView.ViewMode.allCases, id: \.self) { item in
                    Button(item.label) { mode?.wrappedValue = item }
                        .keyboardShortcut(item.shortcut, modifiers: .command)
                }
                Button("Cycle Theme") { NotificationCenter.default.post(name: .cycleTheme, object: nil) }
                    .keyboardShortcut("t", modifiers: [.command, .shift])
            }
        }
        Settings {
            PreferencesView()
        }
    }

    private func wrap(_ opening: String, _ closing: String) {
        guard mode?.wrappedValue == .source || mode?.wrappedValue == .split,
              let editor = NSApp.keyWindow?.firstResponder as? NSTextView,
              editor.isEditable, !editor.isFieldEditor else { return }
        let selected = editor.selectedRange()
        let content = (editor.string as NSString).substring(with: selected)
        editor.insertText(opening + content + closing, replacementRange: selected)
        editor.setSelectedRange(NSRange(location:selected.location + opening.utf16.count, length:selected.length))
    }

    private func openWorkspace() {
        let panel = NSOpenPanel()
        panel.canChooseDirectories = true
        panel.canChooseFiles = false
        panel.allowsMultipleSelection = false
        if panel.runModal() == .OK, let url = panel.url {
            workspace.open(url)
        }
    }
}
#endif

extension Notification.Name {
    static let cycleTheme = Notification.Name("markall.cycleTheme")
}
