// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

#if !MARKALL_RUST
import AppIntents
import SwiftUI

struct MakeMarkAllDocument: AppIntent {
    static var title: LocalizedStringResource = "Make MarkAll Document"
    static var description = IntentDescription("Turn text into a .ma file. Add Save File to choose where to keep it.")
    @Parameter(title:"Source") var source: String
    func perform() async throws -> some IntentResult & ReturnsValue<IntentFile> {
        .result(value:IntentFile(data:Data(source.utf8),filename:"Document.ma"))
    }
}

struct MarkAllShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent:OpenMarkAll(), phrases:["Open \(.applicationName)"],shortTitle:"Open MarkAll",systemImageName:"doc.text")
        AppShortcut(intent:MakeMarkAllDocument(), phrases:["Make a document in \(.applicationName)"],shortTitle:"Make Document",systemImageName:"doc.badge.plus")
    }
}

struct ShortcutMenu: View {
    let source: String
    let url: URL?
    @Environment(\.openURL) private var openURL
    @State private var choosing=false
    @State private var name=""
    @State private var failed=false

    @ViewBuilder private var actions: some View {
        Button("Run Shortcut…",systemImage:"shortcuts") { choosing=true }
        ShareLink(item:source) { Label("Share current text",systemImage:"text.quote") }
        if let url { ShareLink(item:url) { Label("Share saved file",systemImage:"doc") } }
        Button("Open Shortcuts",systemImage:"arrow.up.forward.app") {
            openURL(URL(string:"shortcuts://")!) { failed = !$0 }
        }
    }
    var body: some View {
        Menu { actions } label: { Label("Shortcuts",systemImage:"command") }
            .help("Run a shortcut or share this document")
            .contextMenu { actions }
            .alert("Run Shortcut",isPresented:$choosing) {
                TextField("Shortcut name",text:$name)
                Button("Cancel",role:.cancel) {}
                Button("Send text") {
                    var parts=URLComponents(string:"shortcuts://run-shortcut")!
                    parts.queryItems=[URLQueryItem(name:"name",value:name), URLQueryItem(name:"input",value:"text"),URLQueryItem(name:"text",value:source)]
                    parts.percentEncodedQuery=parts.percentEncodedQuery?.replacingOccurrences(of:"+",with:"%2B")
                    guard let target=parts.url, target.absoluteString.utf8.count < 64000 else { failed=true; return }
                    openURL(target) { failed = !$0 }
                }.disabled(name.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty)
            } message: {
                Text("Enter the name of a shortcut you trust. Shortcuts will receive the entire current document as text.")
            }
            .alert("Could not send to Shortcuts",isPresented:$failed) { Button("OK") {} }
                message: { Text("Check that Shortcuts is installed. For long documents, choose Share saved file.") }
    }
}
#endif
