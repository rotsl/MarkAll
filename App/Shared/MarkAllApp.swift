// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI

/// The macOS application entry point. On iOS, the entry point is
/// `MarkAllIOSApp` in `App/iOS/`.
#if os(macOS)
#if MARKALL_RUST
@_cdecl("markall_editor")
@MainActor func startEditor(_ directory: UnsafePointer<CChar>, _ path: UnsafePointer<CChar>) {
    let resources = URL(fileURLWithPath:String(cString:directory))
    EditorResources.directory = resources
    _ = NotificationCenter.default.addObserver(forName:NSApplication.willTerminateNotification,
                                                object:nil,queue:.main) { _ in
        try? FileManager.default.removeItem(at:resources)
    }
    let argument = String(cString:path)
    if !argument.isEmpty {
        EditorResources.initialURL = URL(fileURLWithPath:argument).standardizedFileURL
    }
    NSApplication.shared.setActivationPolicy(.regular)
    // DocumentGroup otherwise opens a startup file picker on a bare Cargo launch.
    _ = NotificationCenter.default.addObserver(forName:NSApplication.didFinishLaunchingNotification,
                                                object:nil,queue:.main) { _ in
        DispatchQueue.main.async {
            guard NSDocumentController.shared.documents.isEmpty else { return }
            for case let panel as NSOpenPanel in NSApp.windows where panel.isVisible && panel.sheetParent == nil {
                panel.cancel(nil)
            }
            // Cancelling the startup panel normally creates an untitled document.
            // Give AppKit time to register it before falling back on other systems.
            DispatchQueue.main.asyncAfter(deadline:.now()+0.35) {
                if NSDocumentController.shared.documents.isEmpty {
                    NSDocumentController.shared.newDocument(nil)
                }
            }
        }
    }
    MarkAllApp.main()
}
#else
@main
enum ApplicationEntry {
    @MainActor static func main() { MarkAllApp.main() }
}
#endif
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
            #if MARKALL_RUST
            CommandGroup(after: .appInfo) {
                Link("Fund Me",destination:URL(string:"https://github.com/sponsors/rotsl")!)
            }
            #endif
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
