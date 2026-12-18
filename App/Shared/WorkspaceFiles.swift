// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import QuickLook

struct WorkspaceFile: Identifiable {
    let id: URL
    var children: [WorkspaceFile]?

    static func excluded(_ file: URL) -> Bool {
        ["doc","docx","docm","dotx","dotm","rtfdoc"].contains(file.pathExtension.lowercased())
    }

    static func tree(_ folder: URL) -> [WorkspaceFile] {
        let keys: Set<URLResourceKey> = [.isDirectoryKey,.isSymbolicLinkKey,.isRegularFileKey]
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys:Array(keys),
                                                                options:.skipsHiddenFiles)) ?? []
        return files.sorted { $0.lastPathComponent.localizedStandardCompare($1.lastPathComponent) == .orderedAscending }
            .compactMap { url in
                guard let info = try? url.resourceValues(forKeys:keys), info.isSymbolicLink != true else { return nil }
                if info.isDirectory == true { return WorkspaceFile(id:url,children:tree(url)) }
                guard info.isRegularFile == true, !excluded(url) else { return nil }
                return WorkspaceFile(id:url)
            }
    }
}

struct WorkspaceFiles: View {
    @ObservedObject var store: WorkspaceStore
    let select: (URL) -> Void
    @State private var choosing = false
    @State private var copying = false
    @State private var nodes: [WorkspaceFile] = []
    @State private var error: String?

    var body: some View {
        VStack(alignment:.leading) {
            Button("Open Workspace…",systemImage:"folder.badge.plus") { choosing = true }.padding(8)
            Button("Copy Examples…", systemImage:"doc.on.doc") { copying = true }
                .padding(.horizontal,8)
                .fileImporter(isPresented:$copying, allowedContentTypes:[.folder]) { result in
                    do {
                        let parent = try result.get()
                        let access = parent.startAccessingSecurityScopedResource()
                        defer { if access { parent.stopAccessingSecurityScopedResource() } }
                        guard let source = EditorResources.directory?.appendingPathComponent("Examples")
                        else { throw CocoaError(.fileNoSuchFile) }
                        let destination = parent.appendingPathComponent("MarkAll Examples", isDirectory:true)
                        try FileManager.default.copyItem(at:source,to:destination)
                        store.open(parent)
                        error = nil
                    } catch { self.error = error.localizedDescription }
                }
            if let root=store.rootURL {
                Text(root.lastPathComponent).font(.headline).padding(.horizontal,8)
                List(nodes,children:\.children) { item in
                    if item.children != nil {
                        Label(item.id.lastPathComponent,systemImage:"folder")
                    } else {
                        Button { select(item.id) } label: {
                            Label(item.id.lastPathComponent,systemImage:"doc")
                        }.buttonStyle(.plain)
                        .contextMenu {
                            Button("Open",systemImage:"doc") { select(item.id) }
                            ShareLink(item:item.id) { Label("Share saved file",systemImage:"square.and.arrow.up") }
                        }
                    }
                }.listStyle(.sidebar)
            }
            if let error { Text(error).foregroundStyle(.red) }
            Spacer()
        }
        .task(id: store.generation) {
            guard let url=store.rootURL else { return }
            let tree=await Task.detached(priority:.utility) { WorkspaceFile.tree(url) }.value
            if !Task.isCancelled { nodes=tree }
        }
        .fileImporter(isPresented:$choosing,allowedContentTypes:[.folder]) { result in
            do { store.open(try result.get()); error=nil }
            catch { self.error=error.localizedDescription }
        }
    }
}

struct WorkspaceReader: View {
    let url: URL
    let root: URL?
    let theme: String
    @Environment(\.dismiss) private var dismiss
    @StateObject private var state = PreviewState()
    @State private var source: String?
    @State private var error: String?
    @State private var raw = false

    var body: some View {
        NavigationStack {
            Group {
                if let source {
                    if !raw && ["ma","mw","md","markdown"].contains(url.pathExtension.lowercased()) {
                        RendererView(source:.constant(source),fileURL:url,workspaceURL:root,
                                     mode:"preview",theme:theme,previewState:state)
                    } else {
                        ScrollView {
                            Text(verbatim:source).font(.body.monospaced()).textSelection(.enabled)
                                .frame(maxWidth:.infinity, alignment:.leading).padding()
                        }
                    }
                } else if let error { Text(error) }
                else { ProgressView() }
            }
            .navigationTitle(url.lastPathComponent)
            .toolbar {
                if ["ma","mw","md","markdown"].contains(url.pathExtension.lowercased()) {
                    Button(raw ? "Preview" : "Source") { raw.toggle() }
                }
                Button("Done") { dismiss() }
            }
        }
        .task(id:url) {
            do {
                let file=url
                source = try await Task.detached(priority:.userInitiated) {
                    try String(contentsOf:file, encoding:.utf8)
                }.value
            } catch { self.error=error.localizedDescription }
        }
    }
}
