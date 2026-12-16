// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI

struct TemplatePicker: View {
    @Environment(\.dismiss) private var dismiss
    @State private var title = ""
    @State private var author = ""
    @State private var selected = 0
    @State private var templates: [URL] = []
    @State private var error: String?
    @State private var titles: [URL:String] = [:]
    let create: (String) -> Void

    var body: some View {
        NavigationStack {
            Form {
                Picker("Template", selection: $selected) {
                    ForEach(templates.indices, id: \.self) { i in
                        Text(titles[templates[i]] ?? templates[i].deletingPathExtension().lastPathComponent
                            .replacingOccurrences(of: "-", with: " ").capitalized).tag(i)
                    }
                }
                TextField("Title", text: $title)
                TextField("Author", text: $author)
                if let error { Text(error).foregroundStyle(.red) }
            }
            .padding()
            .navigationTitle("New from Template")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Create") {
                        do {
                            let template = try String(contentsOf: templates[selected], encoding: .utf8)
                            let source = template.replacingOccurrences(of: "{{date}}", with: Date.now.ISO8601Format().prefix(10).description)
                                .replacingOccurrences(of: "{{author}}", with: author)
                                .replacingOccurrences(of: "{{title}}", with: title)
                            create(source)
                            dismiss()
                        } catch { self.error = error.localizedDescription }
                    }
                    .disabled(templates.isEmpty || title.isEmpty)
                }
            }
        }
        .frame(minWidth: 300, minHeight: 260)
        .onAppear {
            let manager = FileManager.default
            let user = manager.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
                .appendingPathComponent("MarkAll/Templates")
            let bundled = Bundle.main.resourceURL?.appendingPathComponent("Renderer/Templates")
            templates = [bundled, user].compactMap { $0 }.flatMap {
                (try? manager.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil)) ?? []
            }.filter { $0.pathExtension == "ma" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
            for url in templates {
                guard let source = try? String(contentsOf: url, encoding: .utf8),
                      source.hasPrefix("---"), let front = source.components(separatedBy: "\n---").first,
                      let line = front.split(whereSeparator: \.isNewline).first(where: { $0.hasPrefix("title:") }) else { continue }
                let title = line.dropFirst(6).trimmingCharacters(in: CharacterSet(charactersIn:" \"'"))
                if !title.isEmpty && !title.contains("{{") { titles[url] = title }
            }
            if templates.isEmpty { error = "No templates found." }
        }
    }
}
