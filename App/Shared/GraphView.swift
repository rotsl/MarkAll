// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import UniformTypeIdentifiers

struct GraphView: View {
    @ObservedObject var workspace: WorkspaceStore
    @State private var selectedDocument: WorkspaceDocument?
    @State private var showingWorkspacePicker = false
    @State private var search = ""
    @State private var inspector = false
    @State private var workspaceError: String?

    private var filteredDocuments: [WorkspaceDocument] {
        guard !search.isEmpty else { return workspace.documents }
        return workspace.documents.filter {
            $0.title.localizedCaseInsensitiveContains(search) ||
            $0.relativePath.localizedCaseInsensitiveContains(search) ||
            $0.source.localizedCaseInsensitiveContains(search)
        }
    }

    var body: some View {
        NavigationSplitView {
            List(filteredDocuments, selection: $selectedDocument) { doc in
                VStack(alignment: .leading, spacing: 2) {
                    Text(doc.title)
                        .font(.body)
                    Text(doc.relativePath)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .tag(doc)
            }
            .searchable(text: $search, prompt: "Search workspace")
            .navigationTitle(workspace.rootURL?.lastPathComponent ?? "Workspace")
            .toolbar {
                Button("Open Workspace", systemImage: "folder") { showingWorkspacePicker = true }
                Button("Explore Relationships", systemImage: "list.bullet") { inspector = true }
                Button("Refresh Workspace", systemImage: "arrow.clockwise") { workspace.reload() }
                    .disabled(workspace.rootURL == nil)
            }
        } detail: {
            if let selected = selectedDocument {
                DocumentDetailView(document: selected, workspace: workspace)
                    .toolbar {
                        Button("Show Graph", systemImage: "point.3.connected.trianglepath.dotted") {
                            selectedDocument = nil
                        }
                    }
            } else if !filteredDocuments.isEmpty {
                WorkspaceGraphCanvas(
                    documents: filteredDocuments,
                    edges: workspace.graph.edges,
                    selection: $selectedDocument
                )
            } else {
                ContentUnavailableView(
                    workspace.rootURL == nil ? "Open a workspace" : "No matching documents",
                    systemImage: "folder",
                    description: Text(workspace.rootURL == nil
                        ? "Choose Open Workspace to explore documents and backlinks."
                        : "Choose another search or add documents to the workspace.")
                )
            }
        }
        .fileImporter(isPresented: $showingWorkspacePicker, allowedContentTypes: [.folder]) { result in
            switch result {
            case .success(let url):
                selectedDocument = nil
                workspace.open(url)
            case .failure(let error):
                workspaceError = error.localizedDescription
            }
        }
        .sheet(isPresented: $inspector) { RelationshipBrowser(graph: workspace.graph) }
        .onChange(of: workspace.indexError) { _, error in workspaceError = error }
        .alert("Unable to open workspace", isPresented: Binding(
            get: { workspaceError != nil },
            set: { if !$0 { workspaceError = nil } }
        )) {
            Button("OK") { workspaceError = nil }
        } message: {
            Text(workspaceError ?? "")
        }
    }
}

struct WorkspaceGraphCanvas: View {
    let documents: [WorkspaceDocument]
    let edges: [WorkspaceGraph.Edge]
    @Binding var selection: WorkspaceDocument?
    @AppStorage("themeName") private var theme = "system"
    private var contrast: Bool { theme == "high-contrast" }

    private func neighbours(_ path: String) -> String {
        let names = Set(edges.filter { $0.type == "linksTo" && ($0.from == path || $0.to == path) }
            .map { $0.from == path ? $0.to : $0.from })
        return names.isEmpty ? "No linked documents" : "Linked documents, " + names.sorted().joined(separator: ", ")
    }

    @State private var positions: [URL: CGPoint] = [:]

    var body: some View {
        GeometryReader { geometry in
            let size = CGSize(width: max(geometry.size.width, 500), height: max(geometry.size.height, 400))
            ZStack {
                Canvas { context, _ in
                    for edge in edges where edge.type == "linksTo" {
                        guard let from = documents.firstIndex(where: { $0.relativePath == edge.from }),
                              let to = documents.firstIndex(where: { $0.relativePath == edge.to }) else { continue }
                        var path = Path()
                        path.move(to: position(from, size: size))
                        path.addLine(to: position(to, size: size))
                        context.stroke(path, with: .color(contrast ? .black : .secondary), lineWidth: contrast ? 2.5 : 1.5)
                    }
                }
                ForEach(Array(documents.enumerated()), id: \.element.id) { index, document in
                    Button {
                        selection = document
                    } label: {
                        Text(document.title)
                            .lineLimit(2)
                            .multilineTextAlignment(.center)
                            .padding(10)
                            .frame(width: 120)
                            .frame(minHeight: 50)
                            .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 10))
                            .overlay(RoundedRectangle(cornerRadius: 10).stroke(contrast ? Color.black : Color.accentColor))
                    }
                    .buttonStyle(.plain)
                    .accessibilityValue(neighbours(document.relativePath))
                    .position(position(index, size: size))
                    .gesture(DragGesture(minimumDistance: 3, coordinateSpace: .named("workspaceGraph"))
                        .onChanged { positions[document.id] = $0.location })
                }
            }
            .frame(width: size.width, height: size.height)
            .coordinateSpace(name: "workspaceGraph")
        }
    }

    private func position(_ index: Int, size: CGSize) -> CGPoint {
        if let position = positions[documents[index].id] { return position }
        let angle = Double(index) * 2 * .pi / Double(max(documents.count, 1)) - .pi / 2
        let radius = max(0, min(size.width, size.height) / 2 - 80)
        return CGPoint(x: size.width / 2 + cos(angle) * radius, y: size.height / 2 + sin(angle) * radius)
    }
}

struct DocumentDetailView: View {
    let document: WorkspaceDocument
    let workspace: WorkspaceStore

    var backlinks: [WorkspaceGraph.Edge] {
        workspace.graph.edges.filter { $0.to == document.relativePath && $0.type == "linksTo" }
    }

    var outgoingLinks: [WorkspaceGraph.Edge] {
        workspace.graph.edges.filter { $0.from == document.relativePath && $0.type == "linksTo" }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(document.title).font(.title2)
            Text(document.relativePath).font(.caption).foregroundStyle(.secondary)
            #if os(macOS)
            Button("Open Document") {
                NSDocumentController.shared.openDocument(withContentsOf: document.url, display: true) { _, _, error in
                    if let error { NSApp.presentError(error) }
                }
            }
            #endif
            Divider()
            Group {
                Text("Backlinks").font(.headline)
                if backlinks.isEmpty {
                    Text("No backlinks").foregroundStyle(.secondary)
                } else {
                    ForEach(backlinks, id: \.self) { edge in
                        if let source = workspace.documents.first(where: { $0.relativePath == edge.from }) {
                            VStack(alignment: .leading) {
                                Text(source.title)
                                if let context = source.source.split(separator: "\n").first(where: {
                                    $0.localizedCaseInsensitiveContains("[[\(document.url.deletingPathExtension().lastPathComponent)")
                                }) {
                                    Text(context).font(.caption).foregroundStyle(.secondary)
                                }
                            }
                        }
                    }
                }
            }
            Group {
                Text("Outgoing links").font(.headline)
                if outgoingLinks.isEmpty {
                    Text("No outgoing links").foregroundStyle(.secondary)
                } else {
                    ForEach(outgoingLinks, id: \.self) { edge in
                        Text(edge.to)
                    }
                }
            }
            Spacer()
        }
        .padding()
    }
}

private struct RelationshipBrowser: View {
    let graph: WorkspaceGraph
    @Environment(\.dismiss) private var dismiss
    @State private var search = ""
    @AppStorage("graphNodeType") private var nodeType = ""
    @AppStorage("graphRelation") private var relation = ""
    private var matches: [WorkspaceGraph.Node] {
        let connected = Set(graph.relationships.filter { $0.type == relation }.flatMap { [$0.from, $0.to] })
        return graph.nodes.filter { node in
            (nodeType.isEmpty || node.type == nodeType) &&
            (relation.isEmpty || connected.contains(node.id)) &&
            (search.isEmpty || ([node.label, node.document ?? ""] + node.tags).contains { $0.localizedCaseInsensitiveContains(search) })
        }
    }
    var body: some View {
        NavigationStack {
            VStack {
                HStack {
                    Picker("Node", selection: $nodeType) {
                        Text("All").tag("")
                        ForEach(Set(graph.nodes.map(\.type)).sorted(),id:\.self) { Text($0).tag($0) }
                    }
                    Picker("Relationship", selection: $relation) {
                        Text("All").tag("")
                        ForEach(Set(graph.relationships.map(\.type)).sorted(),id:\.self) { Text($0).tag($0) }
                    }
                }
                List(matches) { node in
                    DisclosureGroup(node.label + " · " + node.type) {
                        ForEach(graph.relationships.filter {
                            ($0.from == node.id || $0.to == node.id) && (relation.isEmpty || $0.type == relation)
                        }, id:\.self) { edge in
                            Text(edge.from + " → " + edge.type + " → " + edge.to).font(.caption)
                        }
                    }
                }
            }.padding()
            .searchable(text:$search)
            .navigationTitle("Relationships")
            .toolbar { Button("Done") { dismiss() } }
        }.frame(minWidth:300,minHeight:320)
    }
}
