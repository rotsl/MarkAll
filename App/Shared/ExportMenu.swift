// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import WebKit
import CoreText
import UniformTypeIdentifiers

private struct ModeKey: FocusedValueKey { typealias Value = Binding<DocumentView.ViewMode> }
private struct ExportKey: FocusedValueKey { typealias Value = (String) -> Void }

extension FocusedValues {
    var markAllMode: Binding<DocumentView.ViewMode>? {
        get { self[ModeKey.self] }
        set { self[ModeKey.self] = newValue }
    }
    var exportMarkAll: ((String) -> Void)? {
        get { self[ExportKey.self] }
        set { self[ExportKey.self] = newValue }
    }
}

private struct OutputFile: FileDocument {
    static var readableContentTypes: [UTType] { [.data, .png, .svg, .pdf] }
    let data: Data
    init(_ data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        self.data = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

struct ExportMenu: View {
    static func label(_ format: String) -> String { format == "ma" ? "MarkAll (.ma, native)" : format.uppercased() }
    static let formats = ["ma","pdf","html","md","mw","typ","tex","svg","png","csv","json","ics","graphml","graph.json","mapack"]
    @ObservedObject var preview: PreviewState
    let name: String
    @ObservedObject var workspace: WorkspaceStore
    #if os(macOS)
    @Environment(\.openDocument) private var openDocument
    #endif
    @State private var imported: String?
    @State private var importing = false
    @State private var choosingFolder = false
    @State private var extracted: [String:String] = [:]
    @State private var mainPath = ""
    @State private var output: OutputFile?
    @State private var suffix = ""
    @State private var presenting = false
    @State private var failure: String?
    @State private var busy = false
    @State private var report = ""
    @State private var showReport = false
    @AppStorage("conversionMode") private var conversionMode = "preserve"
    @AppStorage("pdfPaper") private var paper = "A4"
    @AppStorage("pdfLandscape") private var landscape = false
    @AppStorage("pdfMargin") private var margin = 36.0
    @AppStorage("pdfNumbers") private var numbers = true
    @AppStorage("pngResolution") private var resolution = 300

    var body: some View {
        Menu {
            Picker("Markdown Conversion",selection:$conversionMode) {
                Text("Preserve source").tag("preserve")
                Text("Maximum compatibility").tag("compatible")
                Text("Fully rendered").tag("rendered")
            }
            Button("Last Conversion Report") { showReport=true }.disabled(report.isEmpty)
            Menu("PDF Settings") {
                Picker("Paper", selection: $paper) {
                    ForEach(["A4","Letter","Legal","Tabloid"],id: \.self) { Text($0).tag($0) }
                }
                Picker("Margins", selection: $margin) {
                    Text("Narrow").tag(18.0)
                    Text("Standard").tag(36.0)
                    Text("Wide").tag(72.0)
                }
                Toggle("Landscape", isOn: $landscape)
                Toggle("Page Numbers", isOn: $numbers)
            }
            Picker("PNG Resolution", selection: $resolution) {
                ForEach([300,600,1200], id: \.self) { Text("\($0) DPI").tag($0) }
            }
            Button("Import Portable Package…") { importing = true }
            Divider()
            ForEach(Self.formats,id:\.self) { format in
                Button(Self.label(format)) { export(format) }
            }
        } label: {
            Label("Export",systemImage:"square.and.arrow.up")
        }
        .disabled(!preview.ready || busy)
        .focusedSceneValue(\.exportMarkAll, preview.ready && !busy ? export : nil)
        .fileImporter(isPresented: $importing, allowedContentTypes: [UTType(filenameExtension: "mapack") ?? .data]) {
            importPackage($0)
        }
        .fileImporter(isPresented: $choosingFolder, allowedContentTypes: [.folder]) {
            extractPackage($0)
        }
        .fileExporter(isPresented: $presenting, document: output,
                      contentType: ["png": UTType.png, "svg": .svg, "pdf": .pdf][suffix] ?? .data,
                      defaultFilename: name + "." + suffix) { result in
            if case .failure(let error) = result { failure = error.localizedDescription }
            output = nil
        }
        .alert("Conversion report",isPresented:$showReport) {
            Button("OK") { showReport=false }
        } message: { Text(report) }
        .alert("Package imported", isPresented: Binding(get: { imported != nil }, set: { if !$0 { imported = nil } })) {
            Button("OK") { imported = nil }
        } message: { Text(imported ?? "") }
        .alert("File operation failed", isPresented: Binding(get: { failure != nil }, set: { if !$0 { failure = nil } })) {
            Button("OK") { failure = nil }
        } message: { Text(failure ?? "") }
    }

    private func importPackage(_ result: Result<URL, Error>) {
        guard let web = preview.webView else { return }
        busy = true
        Task { @MainActor in
            defer { busy = false }
            do {
                let file = try result.get()
                let scoped = file.startAccessingSecurityScopedResource()
                defer { if scoped { file.stopAccessingSecurityScopedResource() } }
                guard let size = try file.resourceValues(forKeys: [.fileSizeKey]).fileSize, size <= 128*1024*1024 else {
                    throw CocoaError(.fileReadTooLarge)
                }
                let encoded = try Data(contentsOf: file).base64EncodedString()
                let value = try await web.callAsyncJavaScript("return await window.markall.unpack(data)",
                    arguments: ["data":encoded], in:nil, contentWorld:.page)
                guard let package = value as? [String:Any], let files = package["files"] as? [String:String],
                      let main = package["main"] as? String, files[main] != nil, main.hasSuffix(".ma") else {
                    throw CocoaError(.fileReadCorruptFile)
                }
                extracted = files
                mainPath = main
                choosingFolder = true
            } catch { failure = error.localizedDescription }
        }
    }

    private func extractPackage(_ result: Result<URL, Error>) {
        Task { @MainActor in
            defer { extracted = [:] }
            do {
                let folder = try result.get()
                let scoped = folder.startAccessingSecurityScopedResource()
                defer { if scoped { folder.stopAccessingSecurityScopedResource() } }
                let root = folder.appendingPathComponent("MarkAll-" + UUID().uuidString)
                let manager = FileManager.default
                try manager.createDirectory(at: root, withIntermediateDirectories: false)
                for (path,value) in extracted {
                    guard !path.contains("\\"), !path.contains(":"),
                          !path.split(separator:"/", omittingEmptySubsequences:false).contains(where:{ $0.isEmpty || $0.hasPrefix(".") }),
                          let data = Data(base64Encoded: value) else { throw CocoaError(.fileReadCorruptFile) }
                    let file = root.appendingPathComponent(path)
                    guard file.resolvingSymlinksInPath().path.hasPrefix(root.resolvingSymlinksInPath().path + "/") else {
                        throw CocoaError(.fileWriteNoPermission)
                    }
                    try manager.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories:true)
                    try data.write(to: file, options:.withoutOverwriting)
                }
                #if os(macOS)
                try await openDocument(at: root.appendingPathComponent(mainPath))
                #else
                imported = "Open \(root.lastPathComponent)/\(mainPath) in the folder you selected."
                #endif
            } catch { failure = error.localizedDescription }
        }
    }

    private var paperSize: CGSize {
        let size: CGSize
        switch paper {
        case "Letter": size = CGSize(width:612,height:792)
        case "Legal": size = CGSize(width:612,height:1008)
        case "Tabloid": size = CGSize(width:792,height:1224)
        default: size = CGSize(width:595.28,height:841.89)
        }
        return landscape ? CGSize(width:size.height,height:size.width) : size
    }

    private func paginate(_ data: Data, cuts: [CGFloat]) throws -> Data {
        var sheet = CGRect(origin:.zero,size:paperSize)
        let area = sheet.insetBy(dx:margin,dy:margin)
        let output = NSMutableData()
        guard let provider = CGDataProvider(data:data as CFData),
              let document = CGPDFDocument(provider), let page = document.page(at:1),
              let consumer = CGDataConsumer(data:output),
              let pdf = CGContext(consumer:consumer,mediaBox:&sheet,nil) else { throw CocoaError(.fileWriteUnknown) }
        let bounds = page.getBoxRect(.mediaBox)
        guard bounds.width > 0, area.height > 0 else { throw CocoaError(.fileWriteUnknown) }
        let scale = area.width / bounds.width
        let count = cuts.count - 1
        for index in 0..<count {
            pdf.beginPDFPage(nil)
            pdf.saveGState()
            let height = (cuts[index+1]-cuts[index])*scale
            pdf.clip(to:CGRect(x:area.minX,y:area.maxY-height,width:area.width,height:height))
            pdf.translateBy(x:area.minX, y:area.maxY-bounds.height*scale+cuts[index]*scale)
            pdf.scaleBy(x:scale,y:scale)
            pdf.drawPDFPage(page)
            pdf.restoreGState()
            if numbers {
                let label = NSAttributedString(string:"\(index+1) / \(count)")
                let line = CTLineCreateWithAttributedString(label)
                pdf.textPosition = CGPoint(x:area.maxX-CTLineGetTypographicBounds(line,nil,nil,nil),y:margin/2-3)
                CTLineDraw(line,pdf)
            }
            pdf.endPDFPage()
        }
        pdf.closePDF()
        return output as Data
    }

    private func export(_ format: String) {
        guard preview.ready, let web = preview.webView, !busy else { return }
        busy = true
        Task { @MainActor in
            defer { busy = false }
            do {
                let data: Data
                if format == "pdf" {
                    let ratio = (paperSize.height - 2*margin)/(paperSize.width - 2*margin)
                    defer { web.evaluateJavaScript("window.markall.finishPrint()", completionHandler:nil) }
                    let layout = try await web.callAsyncJavaScript("return window.markall.printLayout(ratio)",
                        arguments:["ratio":ratio], in:nil, contentWorld:.page)
                    guard let values = layout as? [NSNumber], values.count >= 3,
                          let last = values.last else { throw CocoaError(.fileWriteUnknown) }
                    let config = WKPDFConfiguration()
                    config.rect = CGRect(x:0,y:0,width:values[0].doubleValue,height:last.doubleValue)
                    let snapshot = try await web.pdf(configuration: config)
                    data = try paginate(snapshot, cuts:values.dropFirst().map { CGFloat($0.doubleValue) })
                } else {
                    report = try await web.callAsyncJavaScript("return window.markall.report(format,mode)",
                        arguments:["format":format,"mode":conversionMode],in:nil,contentWorld:.page) as? String ?? ""
                    let graph = format.hasPrefix("graph") ? workspace.documents.map {
                        ["path": $0.relativePath,"absolutePath":$0.url.path,"source": $0.source]
                    } : []
                    let value = try await web.callAsyncJavaScript(
                        "return await window.markall.exportFile(format, graph, dpi, mode)",
                        arguments: ["format":format,"graph":graph,"dpi":resolution,"mode":conversionMode], in:nil, contentWorld:.page)
                    guard let string = value as? String else { throw CocoaError(.fileWriteUnknown) }
                    if ["png","mapack"].contains(format) {
                        guard let binary = Data(base64Encoded:string) else { throw CocoaError(.fileWriteUnknown) }
                        data = binary
                    } else { data = Data(string.utf8) }
                }
                suffix = format
                output = OutputFile(data)
                presenting = true
            } catch {
                failure = (error as NSError).userInfo["WKJavaScriptExceptionMessage"] as? String ?? error.localizedDescription
            }
        }
    }
}
