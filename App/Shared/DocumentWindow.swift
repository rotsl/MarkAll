// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI

/// The system document keeps its original binding for the window's lifetime.
/// Sidebar selections get their own file and never write into that binding.
struct DocumentWindow: View {
    @Binding var document: MarkAllDocument
    let fileURL: URL?
    #if MARKALL_RUST
    @EnvironmentObject private var workspace: WorkspaceStore
    @State private var showingFiles = true
    #else
    @State private var showingFiles = false
    #endif
    @State private var selection: WorkspaceBuffer?
    @State private var switching = false
    @State private var confirmReload = false
    @State private var failure: String?
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        VStack(spacing: 0) {
            #if MARKALL_RUST
            studioHeader
            #endif
            if let selection {
                #if !MARKALL_RUST
                HStack {
                    Button("Back to \(fileURL?.lastPathComponent ?? "Untitled")", systemImage: "chevron.backward") {
                        select(nil)
                    }
                    Spacer()
                    Text(selection.url.lastPathComponent).lineLimit(1)
                    Spacer()
                    Button("Reload from disk", systemImage: "arrow.clockwise") { confirmReload = true }
                        .labelStyle(.iconOnly)
                    Button("Save", systemImage: "square.and.arrow.down") { save(selection) }
                        .keyboardShortcut("s", modifiers: .command)
                }
                .padding(8)
                #endif
                WorkspaceEditor(buffer: selection, showingFiles: $showingFiles, select: { select($0) })
                    .id(selection.url)
                    .navigationTitle(selection.url.lastPathComponent)
                    .onDisappear { save(selection) }
            } else {
                DocumentView(document: $document, fileURL: fileURL,
                             showingFiles: $showingFiles, selectDocument: { select($0) })
            }
        }
        #if MARKALL_RUST
        .frame(minWidth:900, idealWidth:1240, minHeight:540, idealHeight:780)
        .background(Color(nsColor:.windowBackgroundColor))
        .task {
            NSApp.activate(ignoringOtherApps:true)
            guard let url=EditorResources.initialURL else { return }
            EditorResources.initialURL=nil
            if url.hasDirectoryPath { workspace.open(url) }
            else if url != fileURL { select(url) }
        }
        #endif
        .disabled(switching)
        .onChange(of: scenePhase) { _, phase in
            if phase != .active, let selection { save(selection) }
        }
        .confirmationDialog("Discard unsaved changes and reload from disk?", isPresented: $confirmReload, titleVisibility: .visible) {
            Button("Discard changes and reload", role: .destructive) {
                guard let selection else { return }
                switching = true
                Task {
                    defer { switching = false }
                    do { try await selection.reload() }
                    catch { failure = error.localizedDescription }
                }
            }
        }
        .alert("Workspace document", isPresented: Binding(
            get: { failure != nil }, set: { if !$0 { failure = nil } }
        )) { Button("OK") { failure = nil } } message: { Text(failure ?? "") }
    }

    #if MARKALL_RUST
    private var studioHeader: some View {
        HStack(spacing:10) {
            HStack(spacing:6) {
                Image(systemName:"waveform.path.ecg").foregroundStyle(RustStudio.lime)
                Text("MarkAll").tracking(-1)
            }.font(.system(size:25,weight:.black,design:.rounded))
            Button("Workspace") {
                showingFiles=true
                RustStudio.choose(.workspace,store:workspace,select:{select($0)})
            }
            .buttonStyle(StudioButton(accent:true))
            Button("Open") { RustStudio.choose(.open,store:workspace,select:{select($0)}) }
            Button("Example") {
                guard let url=EditorResources.directory?.appendingPathComponent("Examples/02 Live model.ma") else { return }
                do {
                    let example=try String(contentsOf:url,encoding:.utf8)
                    if selection == nil && document.source.isEmpty && fileURL == nil {
                        document.source=example
                    } else {
                        let support=try FileManager.default.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:true)
                        let copy=support.appendingPathComponent("MarkAll/Practice/"+UUID().uuidString,isDirectory:true)
                        try FileManager.default.createDirectory(at:copy,withIntermediateDirectories:true)
                        let target=copy.appendingPathComponent(url.lastPathComponent)
                        try example.write(to:target,atomically:true,encoding:.utf8)
                        select(target)
                    }
                } catch { failure=error.localizedDescription }
            }
            if let selection {
                Button { select(nil) } label: { Image(systemName:"chevron.backward") }.help("Return to original document")
                Text(selection.url.lastPathComponent).lineLimit(1).truncationMode(.middle)
                Button { confirmReload=true } label: { Image(systemName:"arrow.clockwise") }.help("Reload from disk")
            } else {
                Text(fileURL?.lastPathComponent ?? "Untitled").foregroundStyle(.secondary).lineLimit(1)
            }
            Spacer()
            if let selection {
                Button("Save") { save(selection) }.keyboardShortcut("s",modifiers:.command)
            } else {
                Button("Save") { NSApp.sendAction(#selector(NSDocument.save(_:)),to:nil,from:nil) }
            }
            Button("Fund Me",systemImage:"heart") {
                NSWorkspace.shared.open(URL(string:"https://github.com/sponsors/rotsl")!)
            }
        }.buttonStyle(StudioButton())
            .padding(.horizontal,16).padding(.vertical,12)
            .foregroundStyle(.white).background(RustStudio.ink)
    }
    #endif

    private func save(_ buffer: WorkspaceBuffer) {
        Task {
            do { try await buffer.flush() }
            catch { failure = error.localizedDescription }
        }
    }

    private func select(_ url: URL?) {
        guard !switching else { return }
        let target = url?.standardizedFileURL.resolvingSymlinksInPath()
        if target == selection?.url { return }
        switching = true
        Task {
            defer { switching = false }
            do {
                try await selection?.flush()
                if let target, target != fileURL?.standardizedFileURL.resolvingSymlinksInPath() {
                    let file = WorkspaceDocumentFile(url: target)
                    let source = try await file.read()
                    selection = WorkspaceBuffer(url: target, file: file, source: source) {
                        failure = $0.localizedDescription
                    }
                } else {
                    selection = nil
                }
            } catch { failure = error.localizedDescription }
        }
    }
}

@MainActor
final class WorkspaceBuffer: ObservableObject {
    let url: URL
    private let file: WorkspaceDocumentFile
    @Published private var document: MarkAllDocument
    private let report: (Error) -> Void
    private var pending: Task<Void, Never>?

    init(url: URL, file: WorkspaceDocumentFile, source: String, report: @escaping (Error) -> Void) {
        self.url = url
        self.file = file
        document = MarkAllDocument(initialSource: source)
        self.report = report
    }

    var binding: Binding<MarkAllDocument> {
        Binding(get: { self.document }, set: { [self] value in
            self.document = value
            self.pending?.cancel()
            self.pending = Task { [weak self] in
                do {
                    try await Task.sleep(for: .milliseconds(300))
                    guard let self else { return }
                    try await file.write(document.source)
                } catch is CancellationError { }
                catch { self?.report(error) }
            }
        })
    }

    func reload() async throws {
        pending?.cancel()
        document = MarkAllDocument(initialSource: try await file.read())
    }

    func flush() async throws {
        pending?.cancel()
        try await file.write(document.source)
    }
}

private struct WorkspaceEditor: View {
    @ObservedObject var buffer: WorkspaceBuffer
    @Binding var showingFiles: Bool
    let select: (URL) -> Void

    var body: some View {
        DocumentView(document: buffer.binding, fileURL: buffer.url,
                     showingFiles: $showingFiles, selectDocument: select)
    }
}
