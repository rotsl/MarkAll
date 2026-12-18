// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import WebKit
import QuickLook

/// The main document view. Holds the source editor on the left and the
/// rendered preview on the right, with a toolbar to switch modes.
struct DocumentView: View {
    @Binding var document: MarkAllDocument
    let fileURL: URL?
    @EnvironmentObject var workspace: WorkspaceStore
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.colorScheme) private var systemColorScheme
    @AppStorage("themeName") private var themeName = "system"
    @State private var showSearch = false
    #if os(macOS)
    @State private var showIndex=false
    #endif
    @State private var showGlossary=false
    @State private var showPreferences = false
    @State private var showAlternatives = false
    @AppStorage("editorFontSize") private var fontSize: Double = 14
    @AppStorage("pdfNumbers") private var pageNumbers = true
    @Binding var showingFiles: Bool
    let selectDocument: (URL) -> Void
    @State private var reading: WorkspaceFile?
    @State private var selectedFile: URL?
    @State private var palette = false
    @State private var pendingCommand: (() -> Void)?
    @State private var commandSearch = ""
    @State private var pickingTemplate = false
    @State private var choosingFiles = false
    @State private var pendingLink: String?
    @State private var pendingMedia: String?
    @State private var pickingMedia = false
    @State private var mediaError: String?
    @State private var mode: ViewMode = .split
    @StateObject private var previewState = PreviewState()

    enum ViewMode: String, CaseIterable, Identifiable {
        case source, preview, split, timeline, gantt, calendar, graph, plot, data, publication
        var id: String { rawValue }
        var label: String {
            switch self {
            case .source: return "Source"
            case .preview: return "Live Preview"
            case .split: return "Split"
            case .graph: return "Graph"
            case .timeline: return "Timeline"
            case .gantt: return "Gantt"
            case .calendar: return "Calendar"
            case .plot: return "Scientific Plot"
            case .data: return "Data Table"
            case .publication: return "Publication Preview"
            }
        }
        var shortcut: KeyEquivalent {
            switch self {
            case .source: "1"
            case .preview: "2"
            case .split: "3"
            case .timeline: "4"
            case .gantt: "5"
            case .calendar: "6"
            case .graph: "7"
            case .plot: "8"
            case .publication: "9"
            case .data: "0"
            }
        }
        var symbol: String {
            switch self {
            case .source: return "doc.plaintext"
            case .preview: return "doc.richtext"
            case .split: return "rectangle.split.2x1"
            case .graph: return "point.3.connected.trianglepath.dotted"
            case .timeline: return "timeline.selection"
            case .gantt: return "chart.bar.xaxis"
            case .calendar: return "calendar"
            case .plot: return "chart.xyaxis.line"
            case .data: return "tablecells"
            case .publication: return "doc.richtext"
            }
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView(.horizontal,showsIndicators:false) { toolbar.labelStyle(.iconOnly) }
            Divider()
            HStack(spacing:0) {
                if showingFiles && !isCompact {
                    #if MARKALL_RUST
                    StudioFiles(store:workspace,current:fileURL,select:openFile).frame(width:214)
                    #else
                    WorkspaceFiles(store:workspace,select:openFile).frame(width:240)
                    #endif
                    Divider()
                }
                content
            }
            #if MARKALL_RUST
            Divider()
            if mode == .split || mode == .preview || mode == .plot {
                StudioSliders(state:previewState)
            }
            HStack {
                Text(fileURL?.lastPathComponent ?? "Untitled")
                Text(" / ")
                Text(workspace.rootURL?.lastPathComponent ?? "Local workspace")
                Spacer()
                Text(previewState.ready ? "Preview ready" : "Updating preview…")
            }.font(.system(.caption,design:.monospaced)).foregroundStyle(.secondary)
                .padding(.horizontal,16).frame(height:30)
            #endif
            if isCompact { compactNavigation }
        }
        .sheet(isPresented:Binding(get:{ showingFiles && isCompact },set:{ showingFiles=$0 })) {
            WorkspaceFiles(store:workspace,select:openFile)
        }
        .quickLookPreview($selectedFile)
        .sheet(item:$reading) { file in
            WorkspaceReader(url:file.id,root:workspace.rootURL,theme:resolvedTheme.rawValue)
        }
        .onChange(of:previewState.link) { _, path in
            guard let path else { return }
            previewState.link=nil
            if path.hasPrefix("markall-media:") {
                let raw=String(path.dropFirst("markall-media:".count))
                chooseMedia(raw)
                return
            }
            if let target=DocumentAssets.resolve(path,beside:fileURL,workspace:workspace.rootURL,permitted:workspace.permittedFiles) {
                openFile(target)
            } else if DocumentAssets.reference(path).hasPrefix("/") || DocumentAssets.reference(path).hasPrefix("file:///") {
                pendingMedia = nil
                pendingLink = path
                choosingFiles = true
            } else if !path.contains("/"), let match=workspace.documents.first(where:{
                $0.title.caseInsensitiveCompare(path) == .orderedSame ||
                $0.url.deletingPathExtension().lastPathComponent.caseInsensitiveCompare(path) == .orderedSame
            }) { openFile(match.url) }
            else { mediaError="File not found in the workspace: \(path)" }
        }
        .onChange(of:workspace.rootURL) { _, _ in showingFiles = !isCompact; previewState.replacements = [:] }
        .background {
            if mode == .source || mode == .graph {
                RendererView(source: $document.source, fileURL: fileURL, workspaceURL: workspace.rootURL, permitted: workspace.permittedFiles, mode: "preview", theme: resolvedTheme.rawValue, previewState: previewState)
                    .frame(width: 760, height: 960).hidden().accessibilityHidden(true)
            }
        }
        .background {
            Button("Command Palette") { commandSearch = ""; palette = true }
                .keyboardShortcut("p", modifiers: [.command,.shift])
                .frame(width:0,height:0).clipped().accessibilityHidden(true)
        }
        #if os(macOS)
        .sheet(isPresented:$showIndex) {
            if let root=workspace.rootURL { AssistantSettings(index:AssistantIndex(root:root)) }
        }
        #endif
        .sheet(isPresented:$showGlossary) { SyntaxGlossary(source:document.source) }
        .sheet(isPresented:$showPreferences) {
            NavigationStack {
                PreferencesView()
                    .navigationTitle("Preferences")
                    .toolbar { Button("Done") { showPreferences=false } }
            }.frame(minWidth:320,minHeight:440)
        }
        .sheet(isPresented:$showAlternatives) {
            AccessibleList(workspace:workspace,preview:previewState)
        }
        .focusedSceneValue(\.accessibleList,$showAlternatives)
        .sheet(isPresented: $palette, onDismiss: {
            let command = pendingCommand
            pendingCommand = nil
            command?()
        }) {
            NavigationStack {
                List {
                    ForEach(paletteActions.filter { commandSearch.isEmpty || $0.0.localizedCaseInsensitiveContains(commandSearch) }, id: \.0) { entry in
                        Button(entry.0) {
                            pendingCommand = entry.1
                            palette = false
                        }
                    }
                    ForEach(ViewMode.allCases.filter { commandSearch.isEmpty || $0.label.localizedCaseInsensitiveContains(commandSearch) }) { view in
                        Button(view.label) { mode = view; palette = false }
                    }
                }
                .searchable(text: $commandSearch, prompt: "Find a command or view")
                .navigationTitle("Command Palette")
                .toolbar { Button("Done") { palette = false } }
            }.frame(minWidth:300,minHeight:340)
        }
        .sheet(isPresented: $pickingTemplate) {
            TemplatePicker { source in
                guard document.source.isEmpty else { return }
                document.source = source
                mode = .source
            }
        }
        .fileImporter(isPresented: $choosingFiles, allowedContentTypes: [.data], allowsMultipleSelection: true) { result in
            defer { pendingLink = nil; pendingMedia = nil }
            do {
                let selected=try result.get()
                if let path=pendingMedia, let file=selected.first {
                    approveMedia(path,file)
                    return
                }
                workspace.permitFiles(selected)
                if let path = pendingLink {
                    guard let file = DocumentAssets.resolve(path, beside:fileURL, workspace:workspace.rootURL,
                                                            permitted:workspace.permittedFiles) else {
                        mediaError = "Select the file referenced by \(path)."
                        return
                    }
                    openFile(file)
                }
            } catch { mediaError = error.localizedDescription }
        }
        .fileImporter(isPresented: $pickingMedia, allowedContentTypes: [.image,.audio,.movie,.pdf]) { result in
            do {
                let url = try result.get()
                guard let folder = fileURL?.deletingLastPathComponent() else { return }
                let scoped = url.startAccessingSecurityScopedResource()
                defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                let root = folder.resolvingSymlinksInPath().path + "/"
                let target = url.resolvingSymlinksInPath().path
                let relative: String
                if target.hasPrefix(root) {
                    relative = String(target.dropFirst(root.count))
                } else {
                    let assets = folder.appendingPathComponent("assets").resolvingSymlinksInPath()
                    guard assets.path.hasPrefix(root) else { throw CocoaError(.fileWriteNoPermission) }
                    try FileManager.default.createDirectory(at: assets, withIntermediateDirectories: true)
                    let copy = assets.appendingPathComponent(url.lastPathComponent)
                    try FileManager.default.copyItem(at: url, to: copy)
                    relative = "assets/" + url.lastPathComponent
                }
                let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-._/"))
                let encoded = relative.addingPercentEncoding(withAllowedCharacters: allowed) ?? relative
                insertExample("![Media](\(encoded))")
            } catch { mediaError = error.localizedDescription }
        }
        .alert("Cannot open file", isPresented: Binding(get: { mediaError != nil }, set: { if !$0 { mediaError = nil } })) {
            Button("OK") { mediaError = nil }
        } message: { Text(mediaError ?? "") }
        .focusedSceneValue(\.markAllMode, $mode)
        .onChange(of: document.source) { _, _ in previewState.ready = false }
        .onChange(of: mode) { old, new in
            if !([ViewMode.source, .graph].contains(old) && [ViewMode.source, .graph].contains(new)) {
                previewState.ready = false
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: .cycleTheme)) { _ in
            let themes = AppearanceTheme.allCases
            let current = AppearanceTheme(rawValue: themeName) ?? .system
            themeName = themes[(themes.firstIndex(of: current)! + 1) % themes.count].rawValue
        }
        .preferredColorScheme((AppearanceTheme(rawValue: themeName) ?? .system).colorScheme)
    }

    private func chooseMedia(_ raw:String) {
        let path=DocumentAssets.reference(raw)
        guard path.hasPrefix("/") || path.hasPrefix("file:///") else { return }
        #if os(macOS)
        let file=URL(fileURLWithPath:path.hasPrefix("file:///") ? String(path.dropFirst(7)) : path)
        let panel=NSOpenPanel()
        panel.message="Choose \(file.lastPathComponent) to display it in the preview."
        panel.prompt="Allow"
        panel.directoryURL=file.deletingLastPathComponent()
        panel.canChooseDirectories=false
        panel.allowsMultipleSelection=false
        panel.begin { result in
            if result == .OK, let selected=panel.url { approveMedia(raw,selected) }
        }
        #else
        pendingLink=nil
        pendingMedia=raw
        choosingFiles=true
        #endif
    }

    private func approveMedia(_ raw:String, _ file:URL) {
        let expected=URL(fileURLWithPath:DocumentAssets.reference(raw)).lastPathComponent
        guard file.lastPathComponent == expected else {
            mediaError="Choose \(expected) to resolve this reference."
            return
        }
        workspace.permitFiles([file])
        let resolved=file.standardizedFileURL.resolvingSymlinksInPath()
        guard workspace.permittedFiles.contains(resolved) else {
            mediaError="Cannot read \(expected)."
            return
        }
        previewState.replacements[raw]=resolved
    }

    private func findInDocument() {
        if mode != .split {mode = .source}
        DispatchQueue.main.async {
            #if os(macOS)
            if #unavailable(macOS 26) {
                let item=NSMenuItem()
                item.tag=NSTextFinder.Action.showReplaceInterface.rawValue
                NSApp.sendAction(#selector(NSTextView.performFindPanelAction(_:)),to:nil,from:item)
                return
            }
            #endif
            showSearch=true
        }
    }

    private var paletteActions: [(String, () -> Void)] {
        [
            ("Find and Replace", findInDocument),
            ("Syntax glossary", { showGlossary=true }),
            ("Workspace Files", { showingFiles.toggle() }),
            ("Accessible Lists", { showAlternatives=true }),
            ("Preferences", { showPreferences=true }),
            ("Zoom in", { fontSize=min(48,fontSize+1) }),
            ("Zoom out", { fontSize=max(8,fontSize-1) }),
            ("Toggle PDF Page Numbers", { pageNumbers.toggle() }),
            ("High contrast", { themeName="high-contrast" })
        ]
    }

    private func openFile(_ url:URL) {
        if isCompact { showingFiles=false }
        if ["ma","mw","md","markdown"].contains(url.pathExtension.lowercased()) {
            selectDocument(url)
            return
        }
        let ext = url.pathExtension.lowercased()
        let text = ["bib","csl","txt","csv","json","xml","py","js","ts","swift","sh","toml","yml","yaml","tex","css","html","r","sql","dot"]
        DispatchQueue.main.async {
            if text.contains(ext) { reading = WorkspaceFile(id:url) }
            else { selectedFile=url }
        }
    }

    @ViewBuilder private var content: some View {
            switch mode {
            case .source:
                SourceEditor(text: $document.source, search:$showSearch)
            case .preview, .timeline, .calendar, .gantt, .plot, .data, .publication:
                preview
            case .split:
                splitView
            case .graph:
                GraphView(workspace: workspace, open: { url in mode = .split; openFile(url) })
            }
    }

    private var isCompact: Bool {
        #if os(iOS)
        horizontalSizeClass == .compact
        #else
        false
        #endif
    }

    /// Stack the panes on narrow screens so both remain usable.
    @ViewBuilder
    private var splitView: some View {
        #if os(macOS)
        HSplitView {
            pane("Source", symbol: "doc.plaintext") {
                SourceEditor(text: $document.source, search:$showSearch)
            }
            pane("Preview", symbol: "doc.richtext") {
                preview
            }
        }
        #else
        let layout = isCompact ? AnyLayout(VStackLayout(spacing: 0)) : AnyLayout(HStackLayout(spacing: 0))
        layout {
            pane("Source", symbol: "doc.plaintext") {
                SourceEditor(text: $document.source, search:$showSearch)
            }
            Divider()
            pane("Preview", symbol: "doc.richtext") {
                preview
            }
        }
        #endif
    }

    private func pane<Content: View>(_ title: String, symbol: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(spacing: 0) {
            HStack {
                #if MARKALL_RUST
                Text(title == "Preview" ? "LIVE PREVIEW" : title.uppercased())
                    .font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                #else
                Label(title, systemImage: symbol)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
                #endif
                Spacer()
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 9)
            .background(.quaternary.opacity(0.35))
            Divider()
            content()
        }
        .frame(minWidth: 0, maxWidth: .infinity, maxHeight: .infinity)
    }

    private var preview: some View {
        ZStack {
            RendererView(source: $document.source, fileURL: fileURL, workspaceURL: workspace.rootURL, permitted: workspace.permittedFiles, mode: mode.rawValue, theme: resolvedTheme.rawValue, previewState: previewState)
            if document.source.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                #if MARKALL_RUST
                StudioWelcome(start:{
                    insertExample("```slider\na: 1..6 step 0.1\n```\n\n```plot\nfunction: sin(a*x)\ndomain: [-6,6]\nrange: [-1,1]\ntitle: Frequency\n```")
                },browse:{
                    showingFiles=true
                    RustStudio.choose(.workspace,store:workspace,select:openFile)
                },commands:{ commandSearch=""; palette=true })
                #else
                VStack(spacing: 10) {
                    Image(systemName: "doc.text")
                        .font(.system(size: 32))
                        .foregroundStyle(.secondary)
                    Text("Your preview is ready")
                        .font(.headline)
                    Text("Start writing in Source, or choose Insert to add an example.")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }
                .padding(24)
                .frame(maxWidth: 340)
                .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14))
                .allowsHitTesting(false)
                #endif
            }
        }
    }

    private func insertExample(_ example: String) {
        if document.source.isEmpty {
            document.source = example
        } else {
            document.source += "\n\n" + example
        }
        mode = .split
    }

    private var toolbar: some View {
        HStack(spacing: 8) {
            #if MARKALL_RUST
            Button("Commands",systemImage:"command") { commandSearch=""; palette=true }.help("Commands (⇧⌘P)")
            #endif
            Button("Workspace Files", systemImage:"sidebar.left") { showingFiles.toggle() }
                .help("Show workspace files")
            #if !MARKALL_RUST
            ShortcutMenu(source:document.source,url:fileURL)
            Link(destination:URL(string:"https://github.com/sponsors/rotsl")!) {
                Label("Fund Me",systemImage:"heart")
            }.help("Fund Me on GitHub")
            #endif
            #if os(macOS)
            if workspace.rootURL != nil {
                Button("Workspace index",systemImage:"doc.text.magnifyingglass") { showIndex=true }
                    .help("Manage the optional Codex or Claude workspace index")
            }
            #endif
            Button("Find and Replace",systemImage:"magnifyingglass") {
                findInDocument()
            }.help("Find and replace in this document")
            Button("Zoom out",systemImage:"minus.magnifyingglass") { fontSize=max(8,fontSize-1) }
                .keyboardShortcut("-",modifiers:.command)
            Button("Zoom in",systemImage:"plus.magnifyingglass") { fontSize=min(48,fontSize+1) }
                .keyboardShortcut("=",modifiers:.command)
            Group {
                Picker("View", selection: $mode) {
                    ForEach(ViewMode.allCases) { m in
                        Text(m.label).tag(m)
                    }
                }
                .pickerStyle(.menu)
                .frame(maxWidth: 360)
            }
            Spacer()
            Menu {
                #if os(macOS)
                Button("Workspace index…") { showIndex=true }.disabled(workspace.rootURL == nil)
                #endif
                Button("Preferences…") { showPreferences=true }
                Button("Accessible Lists") { showAlternatives=true }
                Toggle("PDF Page Numbers",isOn:$pageNumbers)
                Picker("Theme", selection: $themeName) {
                    ForEach(AppearanceTheme.allCases) { theme in
                        Text(theme.label).tag(theme.rawValue)
                    }
                }
            } label: {
                Label("Appearance", systemImage: "paintpalette")
            }
            .help("Choose a theme")
            ExportMenu(preview: previewState, name: fileURL?.deletingPathExtension().lastPathComponent ?? "Untitled",
                       workspace: workspace)
            Button {
                if let webView = previewState.webView {
                    #if os(macOS)
                    webView.printOperation(with: NSPrintInfo.shared).run()
                    #else
                    let printer = UIPrintInteractionController.shared
                    printer.printFormatter = webView.viewPrintFormatter()
                    printer.present(from:webView.bounds,in:webView,animated:true)
                    #endif
                }
            } label: {
                Label("Print or Save PDF", systemImage: "printer")
            }
            .disabled(!previewState.ready || previewState.webView == nil || (mode != .preview && mode != .split))
            .help("Open the print dialog to print or save a PDF")
            Menu {
                Button("Syntax glossary…") { showGlossary=true }
                Divider()
                Link("MarkAll syntax", destination: URL(string: "https://rotsl.automatorpi.uk/MarkAll/reference/markall-syntax/")!)
                Link("Markdown syntax", destination: URL(string: "https://rotsl.automatorpi.uk/MarkAll/reference/markdown-syntax/")!)
                Link("Markwhen compatibility", destination: URL(string: "https://rotsl.automatorpi.uk/MarkAll/reference/markwhen-compatibility/")!)
                Link("All documentation", destination: URL(string: "https://rotsl.automatorpi.uk/MarkAll/")!)
            } label: {
                Label("Help", systemImage: "questionmark.circle")
            }
            Menu {
                Button("New from Template…") { pickingTemplate = true }
                    .disabled(!document.source.isEmpty)
                Button("Allow External Files…") { pendingLink = nil; pendingMedia = nil; choosingFiles = true }
                Button("Insert Image or Media…") { pickingMedia = true }
                    .disabled(fileURL == nil)
                Button("Equation") {
                    insertExample("$$\nE = mc^2\n$$")
                }

                Button("Timeline") {
                    insertExample("```markwhen\n2026-04-01: Project kickoff\n2026-04-15 / 2026-05-01: Build\n```")
                }
                Button("Gantt chart") {
                    insertExample("```gantt\nA: Design (5d)\nB: Build (10d) after A\n```")
                }
                Button("Diagram") {
                    insertExample("```mermaid\ngraph LR\n    A[Idea] --> B[Build]\n    B --> C[Review]\n```")
                }
                Button("Plot") {
                    insertExample("```plot\nfunction: sin(x)\ndomain: [-6.28, 6.28]\nxlabel: x\nylabel: sin(x)\n```")
                }
                Button("Table") {
                    insertExample("| Item | Notes |\n| --- | --- |\n| First | Add a note |\n")
                }
            } label: {
                Label("Insert", systemImage: "plus")
            }
            .help("Append a starter example to this document")
            if !isCompact {
                Text("\(document.source.components(separatedBy: "\n").count) lines")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(.bar)
    }

    private var resolvedTheme: AppearanceTheme {
        let theme = AppearanceTheme(rawValue: themeName) ?? .system
        return theme == .system ? (systemColorScheme == .dark ? .graphiteDark : .graphite) : theme
    }

    private var compactNavigation: some View {
        HStack {
            ForEach([ViewMode.source, .split, .preview, .plot, .graph]) { item in
                navigationButton(item)
            }
        }
        .background(.bar)
    }

    private func navigationButton(_ item: ViewMode) -> some View {
        Button {
            mode = item
        } label: {
            VStack(spacing: 4) {
                Image(systemName: item.symbol)
                    .font(.title3)
                Text(item == .preview ? "Preview" : item == .plot ? "Plot" : item.label)
                    .font(.caption)
            }
            .frame(maxWidth: .infinity)
            .foregroundColor(mode == item ? .accentColor : .secondary)
            .padding(.vertical, 7)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(mode == item ? .isSelected : [])
    }
}

struct SourceEditor: View {
    @Binding var text: String
    @Binding var search: Bool
    @AppStorage("editorFont") private var face="Menlo"
    @AppStorage("editorLineHeight") private var lineHeight=1.3
    @Environment(\.colorScheme) private var colorScheme
    @AppStorage("editorFontSize") private var fontSize: Double = 14
    @AppStorage("themeName") private var themeName = "system"
    @ScaledMetric private var scale: CGFloat = 1

    var body: some View {
        ZStack(alignment: .topLeading) {
            Group {
                if #available(macOS 26, *) {
                    TextEditor(text:$text).findNavigator(isPresented:$search).replaceDisabled(false)
                } else {
                    TextEditor(text:$text)
                }
            }
                .modifier(SuggestedSource(text:$text))
                .accessibilityLabel("Document source")
                 .font(.custom(face,fixedSize:fontSize * scale))
                .lineSpacing(fontSize * scale * (lineHeight-1))
                .scrollContentBackground(.hidden)
                #if MARKALL_RUST
                .foregroundStyle(themeName == "system" ? RustStudio.mint : theme.foreground)
                .background(themeName == "system" ? RustStudio.ink : theme.background)
                .tint(RustStudio.green)
                #else
                .foregroundStyle(theme.foreground)
                .background(theme.background)
                #endif
                .padding(8)
            if text.isEmpty {
                Text("Start writing here…\n\nUse Insert to add an equation, diagram, chart, or table.")
                    .font(.system(.body, design: .monospaced))
                    #if MARKALL_RUST
                    .foregroundStyle(themeName == "system" ? RustStudio.mint.opacity(0.65) : theme.foreground.opacity(0.65))
                    #else
                    .foregroundStyle(.tertiary)
                    #endif
                    .padding(.leading, 14)
                    .padding(.top, 16)
                    .allowsHitTesting(false)
            }
        }
    }

    private var theme: AppearanceTheme {
        let selected = AppearanceTheme(rawValue: themeName) ?? .system
        return selected == .system ? (colorScheme == .dark ? .graphiteDark : .graphite) : selected
    }
}

enum AppearanceTheme: String, CaseIterable, Identifiable {
    case system, graphite, graphiteDark = "graphite-dark", highContrast = "high-contrast", sepia
    var id: String { rawValue }
    var label: String {
        switch self {
        case .system: return "System"
        case .graphite: return "Graphite"
        case .graphiteDark: return "Graphite Dark"
        case .highContrast: return "High contrast"
        case .sepia: return "Sepia"
        }
    }
    var colorScheme: ColorScheme? {
        switch self {
        case .system: return nil
        case .graphiteDark: return .dark
        case .graphite, .highContrast, .sepia: return .light
        }
    }
    var background: Color {
        switch self {
        case .system, .graphite: return Color(red: 0.98, green: 0.98, blue: 0.96)
        case .graphiteDark: return Color(red: 0.12, green: 0.13, blue: 0.15)
        case .highContrast: return .white
        case .sepia: return Color(red: 0.96, green: 0.93, blue: 0.84)
        }
    }
    var foreground: Color {
        switch self {
        case .system, .graphite: return Color(red: 0.18, green: 0.19, blue: 0.20)
        case .graphiteDark: return Color(red: 0.90, green: 0.91, blue: 0.92)
        case .highContrast: return .black
        case .sepia: return Color(red: 0.25, green: 0.19, blue: 0.13)
        }
    }
}

struct PreferencesView: View {
    @AppStorage("editorFontSize") private var fontSize: Double = 14
    @AppStorage("themeName") private var themeName: String = "system"
    @AppStorage("reduceMotion") private var reduceMotion: Bool = false
    @AppStorage("editorFont") private var face="Menlo"
    @AppStorage("editorLineHeight") private var lineHeight=1.3

    var body: some View {
        Form {
            Section("Editor") {
                Picker("Font",selection:$face) {
                    ForEach(["Menlo","Courier","Georgia","Helvetica","Times New Roman"],id:\.self) { Text($0).tag($0) }
                }
                TextField("Installed font name",text:$face)
                Slider(value:$lineHeight,in:1...2.5,step:0.1) {Text("Line height")}
                Text("Line height \(lineHeight, specifier:"%.1f")")
                Slider(value: $fontSize, in: 8...48) { Text("Font size") }
                Text("\(Int(fontSize)) pt").font(.caption).foregroundStyle(.secondary)
            }
            Section("Appearance") {
                Picker("Theme", selection: $themeName) {
                    ForEach(AppearanceTheme.allCases) { theme in
                        Text(theme.label).tag(theme.rawValue)
                    }
                }
                Toggle("Reduce motion", isOn: $reduceMotion)
            }
        }
        .padding(20)
        .frame(maxWidth: 420)
    }
}
