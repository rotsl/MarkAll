// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Foundation
import SwiftUI
import Darwin
import JavaScriptCore

/// Documents remain on disk. The graph is a disposable in-memory index.
@MainActor
final class WorkspaceStore: ObservableObject {
    @Published var generation = 0
    @Published var rootURL: URL?
    @Published var documents: [WorkspaceDocument] = []
    @Published var graph: WorkspaceGraph = WorkspaceGraph.empty

    @Published var indexError: String?
    #if MARKALL_RUST
    @Published private(set) var studioFiles: [URL] = []
    @Published private(set) var studioLoading = false
    private var catalogTask: Task<Void,Never>?

    private func refreshCatalog(_ root:URL) {
        catalogTask?.cancel()
        catalogTask=Task { [weak self] in
            do {
                try await Task.sleep(for:.milliseconds(50))
                let files=try await Task.detached(priority:.userInitiated) { try RustStudio.list(root) }.value
                guard !Task.isCancelled else { return }
                if self?.studioFiles != files { self?.studioFiles=files }
                self?.studioLoading=false
            } catch {
                if !Task.isCancelled { self?.studioLoading=false; self?.indexError=error.localizedDescription }
            }
        }
    }
    #endif
    private var indexing: Task<Void,Never>?
    private var observer: WorkspaceObserver?
    private var scopedRoot: URL?
    @Published private(set) var permittedFiles = Set<URL>()
    private var scopedFiles: [URL] = []

    func permitFiles(_ files: [URL]) {
        for url in files where !WorkspaceFile.excluded(url) {
            let scoped = url.startAccessingSecurityScopedResource()
            let file = url.standardizedFileURL.resolvingSymlinksInPath()
            if (try? file.resourceValues(forKeys:[.isRegularFileKey]).isRegularFile) == true,
               permittedFiles.insert(file).inserted {
                if scoped { scopedFiles.append(url) }
            } else if scoped { url.stopAccessingSecurityScopedResource() }
        }
    }

    init() {
        #if os(macOS)
        var stale = false
        if let data = UserDefaults.standard.data(forKey: "workspaceBookmark"),
           let url = try? URL(resolvingBookmarkData: data, options: [.withSecurityScope, .withoutUI],
                              relativeTo: nil, bookmarkDataIsStale: &stale) {
            open(url)
        }
        #endif
    }

    deinit {
        for file in scopedFiles { file.stopAccessingSecurityScopedResource() }
        indexing?.cancel()
        if let observer { NSFileCoordinator.removeFilePresenter(observer) }
        scopedRoot?.stopAccessingSecurityScopedResource()
    }

    func open(_ url: URL) {
        for file in scopedFiles { file.stopAccessingSecurityScopedResource() }
        scopedFiles.removeAll()
        permittedFiles.removeAll()
        if let observer { NSFileCoordinator.removeFilePresenter(observer) }
        scopedRoot?.stopAccessingSecurityScopedResource()
        scopedRoot = url.startAccessingSecurityScopedResource() ? url : nil
        #if os(macOS)
        let bookmark = try? url.bookmarkData(options: .withSecurityScope, includingResourceValuesForKeys: nil, relativeTo: nil)
        UserDefaults.standard.set(bookmark, forKey: "workspaceBookmark")
        #endif
        documents = []
        graph = .empty
        #if MARKALL_RUST
        studioFiles=[]
        studioLoading=true
        #endif
        rootURL = url
        generation += 1
        reload()
        beginWatching()
    }

    func reload() {
        guard let rootURL else { return }
        #if MARKALL_RUST
        refreshCatalog(rootURL)
        #endif
        indexing?.cancel()
        indexing = Task { [weak self] in
            do {
                try await Task.sleep(for: .milliseconds(125))
                let next = try await Task.detached(priority: .utility) {
                    try WorkspaceGraph.build(from: WorkspaceScanner.scan(rootURL))
                }.value
                guard !Task.isCancelled else { return }
                self?.documents = next.documents
                self?.graph = next
                self?.generation += 1
                self?.indexError = nil
            } catch {
                if !Task.isCancelled { self?.indexError = error.localizedDescription }
            }
        }
    }

    private func beginWatching() {
        guard let rootURL else { return }
        let observer = WorkspaceObserver(rootURL) { [weak self] in
            Task { @MainActor in self?.reload() }
        }
        self.observer = observer
        NSFileCoordinator.addFilePresenter(observer)
    }
}

private final class WorkspaceObserver: NSObject, NSFilePresenter {
    let presentedItemURL: URL?
    let presentedItemOperationQueue = OperationQueue.main
    let refresh: () -> Void

    init(_ url: URL, refresh: @escaping () -> Void) {
        presentedItemURL = url
        self.refresh = refresh
    }
    func presentedItemDidChange() { refresh() }
    func presentedSubitemDidChange(at url: URL) { refresh() }
    func presentedSubitemDidAppear(at url: URL) { refresh() }
    func presentedSubitem(at oldURL: URL, didMoveTo newURL: URL) { refresh() }
    func accommodatePresentedSubitemDeletion(at url: URL, completionHandler: @escaping (Error?) -> Void) {
        completionHandler(nil)
        refresh()
    }
}

struct WorkspaceDocument: Identifiable, Hashable {
    let id: URL
    let url: URL
    let relativePath: String
    let title: String
    let source: String

    var fileName: String { url.lastPathComponent }
}

struct WorkspaceGraph {
    var documents: [WorkspaceDocument]
    var edges: [Edge]

    struct Edge: Hashable, Decodable {
        let from: String
        let to: String
        let type: String
    }

    static let empty = WorkspaceGraph(documents: [], edges: [])

    struct Node: Decodable, Hashable, Identifiable {
        let id: String
        let label: String
        let type: String
        let document: String?
        let tags: [String]
    }

    var nodes: [Node] = []
    var relationships: [Edge] = []

    static func build(from docs: [WorkspaceDocument]) throws -> WorkspaceGraph {
        struct Result: Decodable {
            let nodes: [Node]
            let edges: [Edge]
        }
        guard let url = EditorResources.directory?.appendingPathComponent("dist/workspace.js"),
              let context = JSContext() else { throw CocoaError(.fileNoSuchFile) }
        context.evaluateScript(try String(contentsOf: url,encoding:.utf8))
        let entries = docs.map { ["path":$0.relativePath,"absolutePath":$0.url.path,"source":$0.source] }
        guard let engine = context.objectForKeyedSubscript("MarkAllGraph"),
              let graph = engine.invokeMethod("buildGraph", withArguments: [entries]),
              let json = engine.invokeMethod("graphToJson", withArguments: [graph])?.toString() else {
            throw CocoaError(.fileReadCorruptFile)
        }
        let result = try JSONDecoder().decode(Result.self, from: Data(json.utf8))
        let links = result.edges.compactMap { edge -> Edge? in
            guard edge.type == "linksTo", edge.from.hasPrefix("doc:"), edge.to.hasPrefix("doc:") else { return nil }
            return Edge(from:String(edge.from.dropFirst(4)),to:String(edge.to.dropFirst(4)),type:edge.type)
        }
        return WorkspaceGraph(documents: docs, edges: links, nodes: result.nodes, relationships: result.edges)
    }
}

enum WorkspaceScanner {
    static func scan(_ root: URL) -> [WorkspaceDocument] {
        let allowed = Set(["ma", "md", "mw"])
        let skip = Set(["node_modules", ".git", ".markall", "dist", "build", "DerivedData"])
        var out: [WorkspaceDocument] = []
        let fm = FileManager.default
        guard let enumerator = fm.enumerator(at: root, includingPropertiesForKeys: [.isDirectoryKey], options: [.skipsHiddenFiles]) else {
            return []
        }
        for case let url as URL in enumerator {
            let name = url.lastPathComponent
            if skip.contains(name) {
                enumerator.skipDescendants()
                continue
            }
            let ext = url.pathExtension.lowercased()
            if !allowed.contains(ext) { continue }
            guard url.resolvingSymlinksInPath().path.hasPrefix(root.resolvingSymlinksInPath().path + "/"),
                  let data = try? Data(contentsOf: url),
                  let source = String(data: data, encoding: .utf8) else { continue }
            let relative = url.pathComponents.dropFirst(root.pathComponents.count).joined(separator: "/")
            let title = extractTitle(from: source) ?? url.deletingPathExtension().lastPathComponent
            out.append(WorkspaceDocument(id: url, url: url, relativePath: relative, title: title, source: source))
        }
        return out.sorted { $0.relativePath < $1.relativePath }
    }

    private static func extractTitle(from source: String) -> String? {
        // YAML front matter title field.
        if source.hasPrefix("---\n") {
            let end = source.range(of: "\n---\n", range: source.startIndex..<source.endIndex)
            if let end {
                let fm = String(source[source.index(source.startIndex, offsetBy: 4)..<end.lowerBound])
                for line in fm.split(separator: "\n") {
                    if line.hasPrefix("title:") {
                        return String(line.dropFirst(6)).trimmingCharacters(in: .whitespaces)
                    }
                }
            }
        }
        // First heading.
        for line in source.split(separator: "\n") {
            if line.hasPrefix("# ") {
                return String(line.dropFirst(2)).trimmingCharacters(in: .whitespaces)
            }
        }
        return nil
    }
}
