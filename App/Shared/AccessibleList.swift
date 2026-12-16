// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import WebKit

private struct AccessibleKey: FocusedValueKey { typealias Value = Binding<Bool> }
extension FocusedValues {
    var accessibleList: Binding<Bool>? {
        get { self[AccessibleKey.self] }
        set { self[AccessibleKey.self] = newValue }
    }
}

struct AccessibleList: View {
    @ObservedObject var workspace: WorkspaceStore
    @ObservedObject var preview: PreviewState
    @Environment(\.dismiss) private var dismiss
    @State private var events:[String]=[]

    var body: some View {
        NavigationStack {
            List {
                Section("Events") {
                    ForEach(events.indices,id:\.self) { Text(events[$0]) }
                }
                Section("Workspace nodes") {
                    ForEach(workspace.graph.nodes) { node in
                        let links=workspace.graph.relationships.filter { $0.from==node.id || $0.to==node.id }
                        DisclosureGroup(node.label + ", " + node.type + ", \(links.count) relationships") {
                            ForEach(links.indices,id:\.self) { i in
                                Text(links[i].from+" "+links[i].type+" "+links[i].to)
                            }
                        }
                    }
                }
            }
            .navigationTitle("Events and graph")
            .toolbar { Button("Done") { dismiss() } }
            .task(id:preview.ready) {
                if preview.ready, let web=preview.webView {
                    events=(try? await web.evaluateJavaScript("window.markall.eventList()") as? [String]) ?? []
                }
            }
        }.frame(minWidth:300,minHeight:340)
    }
}
