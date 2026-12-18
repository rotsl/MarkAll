// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

#if MARKALL_RUST
import SwiftUI
import WebKit
import UniformTypeIdentifiers

@_silgen_name("ma_request")
private func studioRequest(_ data:UnsafePointer<CChar>) -> UnsafeMutablePointer<CChar>?
@_silgen_name("ma_free")
private func studioFree(_ data:UnsafeMutablePointer<CChar>)

@MainActor
enum RustStudio {
    static let lime = Color(red:0.79, green:1, blue:0.35)
    static let coral = Color(red:1, green:0.58, blue:0.53)
    static let ink = Color(red:0.045, green:0.11, blue:0.105)
    static let mint = Color(red:0.83, green:0.97, blue:0.91)
    static let green = Color(red:0.02, green:0.52, blue:0.33)

    nonisolated static func list(_ root: URL) throws -> [URL] {
        let data = try JSONSerialization.data(withJSONObject:["folder":root.path,"all":true])
        let request = String(decoding:data,as:UTF8.self)
        guard let response=request.withCString({ studioRequest($0) }) else { throw CocoaError(.fileReadUnknown) }
        defer { studioFree(response) }
        let names = try JSONDecoder().decode([String].self,from:Data(bytes:response,count:strlen(response)))
        return names.map { root.appendingPathComponent($0,isDirectory:false) }
    }

    enum Action {
        case workspace, copy, open
        var title: String {
            switch self {
            case .workspace: "Open Workspace"
            case .copy: "Copy Examples"
            case .open: "Open"
            }
        }
    }

    static func choose(_ action: Action, store: WorkspaceStore, select: @escaping (URL) -> Void) {
        let panel = NSOpenPanel()
        panel.title = action.title
        panel.prompt = action.title
        panel.canChooseDirectories = action != .open
        panel.canChooseFiles = action == .open
        panel.canCreateDirectories = action == .copy
        panel.allowsMultipleSelection = false
        if action == .open {
            panel.allowedContentTypes = ["ma","mw","md","markdown"].compactMap { UTType(filenameExtension:$0) }
            panel.directoryURL = store.rootURL
        }
        if action == .copy {
            panel.message = "Choose a parent folder. MarkAll will create and open a new copy of the examples."
        }
        NSApp.activate(ignoringOtherApps:true)
        let finish: (NSApplication.ModalResponse) -> Void = { response in
            guard response == .OK, let url = panel.url else { return }
            switch action {
            case .workspace: store.open(url)
            case .open: select(url)
            case .copy:
                guard let source = EditorResources.directory?.appendingPathComponent("Examples") else {
                    NSApp.presentError(CocoaError(.fileNoSuchFile))
                    return
                }
                Task {
                    do {
                        let folder = try await Task.detached(priority:.userInitiated) {
                            try copyExamples(from:source, into:url)
                        }.value
                        store.open(folder)
                        select(folder.appendingPathComponent("00 Start here.ma"))
                    } catch { NSApp.presentError(error) }
                }
            }
        }
        // AppKit manages the modal session even if a previously dismissed
        // sheet still owns the key window during a focus transition.
        finish(panel.runModal())
    }

    nonisolated static func copyExamples(from source:URL, into parent:URL) throws -> URL {
        let fm = FileManager.default
        var index = 1
        var destination = parent.appendingPathComponent("MarkAll Examples",isDirectory:true)
        while fm.fileExists(atPath:destination.path) {
            index += 1
            destination = parent.appendingPathComponent("MarkAll Examples \(index)",isDirectory:true)
        }
        try fm.copyItem(at:source,to:destination)
        return destination
    }
}

struct StudioButton: ButtonStyle {
    var accent=false
    @Environment(\.accessibilityReduceMotion) private var reduce
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.system(size:12,weight:.semibold))
            .foregroundStyle(accent ? RustStudio.ink : Color.white)
            .padding(.horizontal,12).frame(height:30)
            .background(accent ? RustStudio.lime : Color.white.opacity(configuration.isPressed ? 0.3 : 0.12),in:Capsule())
            .contentShape(Capsule())
            .scaleEffect(configuration.isPressed && !reduce ? 0.96 : 1)
            .animation(reduce ? nil : .easeOut(duration:0.15),value:configuration.isPressed)
    }
}

struct StudioWelcome: View {
    let start: () -> Void
    let browse: () -> Void
    let commands: () -> Void
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:13) {
                HStack {
                    Circle().fill(RustStudio.coral).frame(width:9,height:9)
                    Text("MARKALL   /   RUST").font(.caption.monospaced().bold()).tracking(1)
                    Spacer()
                    Image(systemName:"waveform.path.ecg")
                }
                Text("Live\npreview").font(.system(size:48,weight:.black,design:.rounded))
                    .tracking(-2).lineSpacing(-6).minimumScaleFactor(0.75)
                Text("Start writing in Source. Your document will appear here as you type.")
                    .font(.body).fixedSize(horizontal:false,vertical:true)
                Button("Try a live curve",systemImage:"chart.xyaxis.line",action:start)
                    .buttonStyle(StudioButton(accent:true))
                Divider()
                Button("Open workspace",systemImage:"folder",action:browse)
                Button("Commands   ⇧⌘P",systemImage:"command",action:commands)
            }.buttonStyle(.plain).foregroundStyle(.white).padding(21)
                .frame(maxWidth:.infinity,alignment:.leading)
        }.background(LinearGradient(colors:[RustStudio.ink,Color(red:0.04,green:0.25,blue:0.2)],startPoint:.topLeading,endPoint:.bottomTrailing))
    }
}

struct StudioFiles: View {
    @ObservedObject var store: WorkspaceStore
    let current: URL?
    let select: (URL) -> Void
    @State private var query = ""
    @State private var notesOnly=false
    @State private var hovered: URL?
    @Environment(\.accessibilityReduceMotion) private var reduce
    private var filtered:[URL] {
        files.filter { url in
            (!notesOnly || ["ma","mw","md","markdown"].contains(url.pathExtension.lowercased()))
            && (query.isEmpty || path(url).localizedCaseInsensitiveContains(query))
        }
    }
    private var files: [URL] { store.studioFiles }
    private var loading: Bool { store.studioLoading }

    private func path(_ url:URL) -> String {
        guard let root=store.rootURL else { return url.lastPathComponent }
        return String(url.path.dropFirst(root.path.count+1))
    }

    var body: some View {
        VStack(alignment:.leading,spacing:9) {
            Text("WORKSPACE").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            TextField("Filter files",text:$query).textFieldStyle(.roundedBorder)
            if let root=store.rootURL {
                Text(root.lastPathComponent).font(.headline).lineLimit(1).help(root.path)
                Picker("Filter by type",selection:$notesOnly) {
                    Text("All \(files.count)").tag(false)
                    Text("Notes").tag(true)
                }.pickerStyle(.segmented).labelsHidden()
                if loading && files.isEmpty { ProgressView().controlSize(.small) }
                if files.isEmpty && !loading { Text("No visible files").foregroundStyle(.secondary) }
            } else {
                Button("Open Workspace…",systemImage:"folder.badge.plus") {
                    RustStudio.choose(.workspace,store:store,select:select)
                }
            }
            Button("Copy Examples…",systemImage:"doc.on.doc") {
                RustStudio.choose(.copy,store:store,select:select)
            }
            if let error=store.indexError { Text(error).font(.caption).foregroundStyle(.red) }
            ScrollView {
                LazyVStack(spacing:2) {
                    ForEach(filtered,id:\.self) { url in
                        let active = url.standardizedFileURL == current?.standardizedFileURL
                        Button { select(url) } label: {
                            Text(path(url)).lineLimit(1).truncationMode(.middle)
                                .font(.system(size:13,weight:active ? .bold : .medium))
                                .frame(maxWidth:.infinity,alignment:.leading)
                                .padding(.horizontal,8).frame(height:29)
                                .background(active ? RustStudio.green.opacity(0.21) : hovered == url ? Color.primary.opacity(0.07) : Color.clear,
                                            in:RoundedRectangle(cornerRadius:6))
                                .contentShape(Rectangle())
                        }.buttonStyle(.plain).help(url.path)
                            .onHover { inside in
                                withAnimation(reduce ? nil : .easeOut(duration:0.12)) {
                                    if inside { hovered=url } else if hovered==url { hovered=nil }
                                }
                            }
                            .contextMenu {
                                Button("Open") { select(url) }
                                Button("Show in Finder") { NSWorkspace.shared.activateFileViewerSelecting([url]) }
                                ShareLink(item:url)
                            }
                    }
                }
            }
        }
        .padding(12)
        .onChange(of:store.rootURL) { _,_ in query="" }
    }
}

/// Drive the renderer's existing inputs so a drag only redraws dependent plots.
struct StudioSliders: View {
    @ObservedObject var state: PreviewState
    @State private var controls: [Control] = []
    private struct Control: Decodable, Identifiable {
        let id: Int
        let name: String
        let min, max, step: Double
        var value: Double
    }

    var body: some View {
        VStack(spacing:0) {
            if !controls.isEmpty {
                ScrollView(.horizontal) {
                    HStack(spacing:22) {
                        ForEach($controls) { $control in
                            HStack {
                                Text(control.name).font(.system(.callout,design:.monospaced))
                                Slider(value:Binding(get:{ control.value },set:{ value in
                                    control.value=value
                                    apply(control.id,value)
                                }),in:control.min...control.max,step:control.step)
                                    .frame(width:170).tint(RustStudio.green)
                                    .accessibilityLabel(control.name)
                                Text(control.value.formatted(.number.precision(.significantDigits(1...6))))
                                    .monospacedDigit().frame(minWidth:48,alignment:.leading)
                            }
                        }
                    }.padding(.horizontal,16).frame(height:42)
                }.disabled(!state.ready)
            } else { Color.clear.frame(height:0) }
        }
        .task(id:state.ready) {
            guard state.ready, let web=state.webView else { return }
            let script = """
            const inputs = Array.from(document.querySelectorAll('#root section.slider .variable-slider input[type=range]'));
            const controls = inputs.map((el,id)=>({id,name:el.closest('label').querySelector('span').textContent,
              min:+el.min,max:+el.max,step:+el.step,value:+el.value}));
            if(controls.some(c=>![c.min,c.max,c.step,c.value].every(Number.isFinite)||c.min>=c.max||c.step<=0))return '[]';
            let style=document.getElementById('studio-controls');
            if(!style){
              style=document.createElement('style');style.id='studio-controls';
              style.textContent='@media screen { body:not(.printing) #root section.slider .variable-slider {display:none} }';
              document.head.append(style);
            }
            return JSON.stringify(controls);
            """
            let result: String? = await withCheckedContinuation { continuation in
                web.callAsyncJavaScript(script,arguments:[:],in:nil,in:.page) { response in
                    continuation.resume(returning:(try? response.get()) as? String)
                }
            }
            guard let json=result, !Task.isCancelled, web===state.webView else { return }
            controls=(try? JSONDecoder().decode([Control].self,from:Data(json.utf8))) ?? []
        }
        .onDisappear {
            state.webView?.evaluateJavaScript("document.getElementById('studio-controls')?.remove()")
        }
    }

    private func apply(_ index:Int,_ value:Double) {
        state.webView?.callAsyncJavaScript("""
            const el=document.querySelectorAll('#root section.slider .variable-slider input[type=range]')[index];
            if(!el)return;
            el.value=value;
            el.dispatchEvent(new Event('input',{bubbles:true}));
            """,arguments:["index":index,"value":value],in:nil,in:.page,completionHandler:nil)
    }
}
#endif
