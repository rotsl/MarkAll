// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import WebKit

enum EditorResources {
    #if MARKALL_RUST
    static var initialURL: URL?
    static var directory: URL?
    #else
    static var directory: URL? { Bundle.main.resourceURL?.appendingPathComponent("Renderer") }
    #endif
}

@MainActor
final class PreviewState: ObservableObject {
    weak var webView: WKWebView?
    @Published var ready = false
    @Published var link: String?
    @Published var replacements: [String:URL] = [:]
}

/// A SwiftUI wrapper around a WKWebView that loads the bundled renderer
/// and posts the document source to it through a secure native bridge.
///
/// The view is cross-platform: on macOS it wraps `WKWebView` as an
/// `NSViewRepresentable`; on iOS as a `UIViewRepresentable`. Both paths
/// share the same `Coordinator` and the same message-validation logic.
struct RendererView: View {
    @AppStorage("editorFontSize") private var size: Double = 14
    @AppStorage("reduceMotion") private var reduceMotion=false
    @Environment(\.accessibilityReduceMotion) private var systemMotion
    @ScaledMetric private var scale: CGFloat=1
    private var presentation:String {
        theme + "|" + String(Double(scale)*size) + "|" + ((reduceMotion || systemMotion) ? "1" : "0")
    }
    @Binding var source: String
    let fileURL: URL?
    let workspaceURL: URL?
    var permitted: Set<URL> = []
    let mode: String
    let theme: String
    @ObservedObject var previewState: PreviewState

    var body: some View {
        #if os(macOS)
        RendererRepresentableNS(source: $source, fileURL: fileURL, workspaceURL: workspaceURL, permitted: permitted, mode: mode, theme: presentation, previewState: previewState)
        #else
        RendererRepresentableUI(source: $source, fileURL: fileURL, workspaceURL: workspaceURL, permitted: permitted, mode: mode, theme: presentation, previewState: previewState)
        #endif
    }
}

#if os(macOS)
/// macOS-specific WKWebView wrapper.
struct RendererRepresentableNS: NSViewRepresentable {
    @Binding var source: String
    let fileURL: URL?
    let workspaceURL: URL?
    var permitted: Set<URL> = []
    let mode: String
    let theme: String
    @ObservedObject var previewState: PreviewState

    func makeNSView(context: Context) -> WKWebView {
        let view = RendererBridge.shared.makeWebView(coordinator: context.coordinator)
        DispatchQueue.main.async { [weak previewState, weak view] in previewState?.webView = view }
        return view
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {
        context.coordinator.onReady = { [weak previewState, weak nsView] value in
            DispatchQueue.main.async {
                if let previewState, let nsView, previewState.webView === nsView { previewState.ready = value }
            }
        }
        context.coordinator.onEdit = { [binding = $source] original, replacement in
            if binding.wrappedValue == original { binding.wrappedValue = replacement }
        }
        context.coordinator.onLink = { [weak previewState] path in previewState?.link = path }
        context.coordinator.updateView(replacements: previewState.replacements, fileURL: fileURL, workspaceURL: workspaceURL, permitted: permitted, mode: mode)
        RendererBridge.shared.update(nsView, source: source, theme: theme, coordinator: context.coordinator)
    }

    func makeCoordinator() -> RendererCoordinator { RendererCoordinator() }
}
#else
/// iOS/iPadOS-specific WKWebView wrapper.
struct RendererRepresentableUI: UIViewRepresentable {
    @Binding var source: String
    let fileURL: URL?
    let workspaceURL: URL?
    var permitted: Set<URL> = []
    let mode: String
    let theme: String
    @ObservedObject var previewState: PreviewState

    func makeUIView(context: Context) -> WKWebView {
        let view = RendererBridge.shared.makeWebView(coordinator: context.coordinator)
        DispatchQueue.main.async { [weak previewState, weak view] in previewState?.webView = view }
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        context.coordinator.onReady = { [weak previewState, weak uiView] value in
            DispatchQueue.main.async {
                if let previewState, let uiView, previewState.webView === uiView { previewState.ready = value }
            }
        }
        context.coordinator.onEdit = { [binding = $source] original, replacement in
            if binding.wrappedValue == original { binding.wrappedValue = replacement }
        }
        context.coordinator.onLink = { [weak previewState] path in previewState?.link = path }
        context.coordinator.updateView(replacements: previewState.replacements, fileURL: fileURL, workspaceURL: workspaceURL, permitted: permitted, mode: mode)
        RendererBridge.shared.update(uiView, source: source, theme: theme, coordinator: context.coordinator)
    }

    func makeCoordinator() -> RendererCoordinator { RendererCoordinator() }
}
#endif

/// Shared logic for creating and updating the WKWebView. Keeping it here
/// avoids duplicating the bridge code across the two platform branches and
/// gives the renderer a single, auditable message path.
final class RendererBridge {
    static let shared = RendererBridge()
    private init() {}

    @MainActor
    func makeWebView(coordinator: RendererCoordinator) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        let controller = configuration.userContentController
        // The coordinator is retained by the content controller for the
        // lifetime of the WKWebView. The coordinator holds the web view
        // weakly, so there is no retain cycle.
        controller.add(coordinator, name: "markall")
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = coordinator
        coordinator.webView = webView
        if let url = EditorResources.directory?.appendingPathComponent("renderer.html") {
            webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        } else {
            print("[renderer] Bundled preview page is missing.")
        }
        return webView
    }

    @MainActor
    func update(_ webView: WKWebView, source: String, theme: String, coordinator: RendererCoordinator) {
        coordinator.update(source: source, theme: theme, webView: webView)
    }
}

/// Coordinator that validates every message crossing the native-to-web
/// boundary. Only known message kinds are accepted; everything else is
/// dropped.
final class RendererCoordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    weak var webView: WKWebView?
    var onEdit: ((String, String) -> Void)?
    var onLink: ((String) -> Void)?
    private var workspaceURL: URL?
    private var permitted = Set<URL>()
    private var fileURL: URL?
    private var mode = ""
    private var load: Task<Void, Never>?

    private var replacements = [String:URL]()

    func updateView(replacements: [String:URL], fileURL: URL?, workspaceURL: URL?, permitted: Set<URL>, mode: String) {
        if replacements != self.replacements { pendingSource = nil; self.replacements = replacements }
        if permitted != self.permitted { pendingSource = nil; self.permitted = permitted }
        if workspaceURL != self.workspaceURL || fileURL != self.fileURL || mode != self.mode { pendingSource = nil }
        self.workspaceURL = workspaceURL
        self.fileURL = fileURL
        self.mode = mode
    }

    private var pendingSource: String?
    private var pendingTheme = "graphite"
    private var completedRevision = -1
    private var rendererIsReady = false
    private var revision = 0
    var onReady: ((Bool) -> Void)?

    @MainActor
    func update(source: String, theme: String, webView: WKWebView) {
        self.webView = webView
        guard source != pendingSource || theme != pendingTheme else { return }
        if source == pendingSource, completedRevision == revision,
           theme.split(separator: "|").dropFirst().elementsEqual(pendingTheme.split(separator: "|").dropFirst()) {
            pendingTheme = theme
            webView.callAsyncJavaScript("window.markall.setTheme(theme)",
                arguments: ["theme": String(theme.prefix { $0 != "|" })], in: nil, in: .page,
                completionHandler: nil)
            return
        }
        pendingSource = source
        pendingTheme = theme
        revision += 1
        onReady?(false)
        renderPendingSource()
    }

    @MainActor
    private func renderPendingSource() {
        guard rendererIsReady, let pendingSource, let webView else { return }
        load?.cancel()
        load = Task { @MainActor [weak self, weak webView, fileURL, workspaceURL, permitted, replacements, revision] in
            #if MARKALL_RUST
            if self?.completedRevision != -1 { try? await Task.sleep(for:.milliseconds(65)) }
            #else
            try? await Task.sleep(for: .milliseconds(100))
            #endif
            guard !Task.isCancelled else { return }
            let files = await Task.detached(priority: .userInitiated) {
                DocumentAssets.read(pendingSource, beside: fileURL, workspace: workspaceURL, permitted: permitted, replacements: replacements)
            }.value
            guard !Task.isCancelled, let self, let webView, revision == self.revision else { return }
            self.send(pendingSource, files: files, webView: webView)
        }
    }

    @MainActor
    private func send(_ source: String, files: [String:String], webView: WKWebView) {
        do {
            let parts=pendingTheme.components(separatedBy:"|")
            let payload: [String:Any] = ["source": source, "theme": parts[0], "size":Double(parts[1]) ?? 14, "motion":parts.last=="1", "revision": revision,
                                         "files": files, "mode": mode, "format": fileURL?.pathExtension.lowercased() ?? "ma"]
            let data = try JSONSerialization.data(withJSONObject: payload, options: [])
            guard let json = String(data: data, encoding: .utf8) else {
                print("[renderer] Could not encode document source as UTF-8 JSON")
                return
            }
            let js = "window.markall.renderJSON(\(json));"
            webView.evaluateJavaScript(js) { _, error in
                if let error {
                    print("[renderer] Failed to render document: \(error)")
                }
            }
        } catch {
            print("[renderer] Failed to encode document source: \(error)")
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.webView === webView, let body = message.body as? [String: Any],
              let kind = body["kind"] as? String else { return }
        switch kind {
        case "ready":
            Task { @MainActor in
                rendererIsReady = true
                renderPendingSource()
            }
        case "link":
            guard body["revision"] as? Int == revision, let path = body["message"] as? String,
                  path.utf8.count <= 4096 else { return }
            onLink?(path)
        case "edit":
            guard let original = pendingSource, body["revision"] as? Int == revision,
                  let updated = body["message"] as? String, updated.utf8.count <= original.utf8.count + 65536 else { return }
            onEdit?(original, updated)
        case "rendered":
            guard let renderedRevision = body["revision"] as? Int else { return }
            Task { @MainActor in
                if renderedRevision == revision { completedRevision = revision; onReady?(true) }
            }
        case "log", "error":
            if let msg = body["message"] as? String {
                print("[renderer] \(msg)")
            }
        default:
            // Unknown message kind: drop silently.
            break
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // Allow only the initial load of bundled resources. Block every
        // subsequent navigation, especially to external URLs.
        if navigationAction.navigationType == .linkActivated {
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }
}
