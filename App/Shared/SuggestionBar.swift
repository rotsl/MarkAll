// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI

#if os(macOS)
private typealias SourceTextView = NSTextView
private let sourceChanged=NSText.didChangeNotification
#else
private typealias SourceTextView = UITextView
private let sourceChanged=UITextView.textDidChangeNotification
#endif

private struct SuggestionPreferences: Codable {
    var snippets = [String:String]()
    var hidden = Set<String>()
    static func read(_ data:Data) -> Self {
        (try? JSONDecoder().decode(Self.self,from:data)) ?? Self()
    }
}

@MainActor private final class CompletionSession: ObservableObject {
    weak var editor: SourceTextView?
    @Published var match: SyntaxMatch?
    private var token = ""

    func changed(_ view:SourceTextView) {
        #if os(macOS)
        guard !view.hasMarkedText(), view.selectedRange().length == 0 else { match=nil; return }
        let text=view.string, caret=view.selectedRange().location
        #else
        guard view.markedTextRange == nil, view.selectedRange.length == 0 else { match=nil; return }
        let text=view.text ?? "", caret=view.selectedRange.location
        #endif
        editor=view
        match=SyntaxGuide.match(text,caret:caret)
        if let match { token=(text as NSString).substring(with:match.range) }
    }

    func insert(_ item:SyntaxItem, preferences:SuggestionPreferences, source:Binding<String>) {
        guard let editor, let match else { return }
        defer { self.match=nil }
        #if os(macOS)
        let text=editor.string as NSString
        let selection=editor.selectedRange()
        #else
        let text=(editor.text ?? "") as NSString
        let selection=editor.selectedRange
        #endif
        var range=match.range
        guard selection.length==0, NSMaxRange(range)==selection.location,
              selection.location<=text.length, text.substring(with:range)==token else { return }
        var value=preferences.snippets[item.id] ?? item.snippet
        if item.group=="Front matter" {
            value += "\n\n" + text.substring(to:range.location)
            range=NSRange(location:0,length:selection.location)
        }
        if token.hasPrefix("~~~") { value=value.replacingOccurrences(of:"```",with:"~~~") }
        if item.group=="Blocks" || item.group=="Code" {
            let fence=String(token.prefix(3))
            let next=text.substring(from:selection.location)
            if next.hasPrefix("\n"+fence) && value.hasSuffix("\n"+fence) { value.removeLast(4) }
        }
        if ["Citation styles","Plot types"].contains(item.group), range.location>0,
           text.character(at:range.location-1)==58 { value=" "+value }
        guard source.wrappedValue == text as String else { return }
        let updated=text.replacingCharacters(in:range,with:value)
        source.wrappedValue=updated
        let caret=NSRange(location:range.location+value.utf16.count,length:0)
        DispatchQueue.main.async { [weak editor] in
            guard let editor else { return }
            #if os(macOS)
            guard editor.string==updated else { return }
            editor.window?.makeFirstResponder(editor)
            editor.setSelectedRange(caret)
            editor.scrollRangeToVisible(caret)
            #else
            guard editor.text==updated else { return }
            editor.selectedRange=caret
            editor.scrollRangeToVisible(caret)
            #endif
        }
    }
}

struct SuggestedSource: ViewModifier {
    @Binding var text:String
    @FocusState private var focused:Bool
    @StateObject private var session=CompletionSession()
    @AppStorage("typingSuggestions") private var enabled=true
    @AppStorage("completionPreferences") private var settings=Data()
    @State private var edit:SyntaxItem?

    func body(content:Content) -> some View {
        let preferences=SuggestionPreferences.read(settings)
        let choices=(session.match?.items ?? []).filter { !preferences.hidden.contains($0.id) }
        content
            .focused($focused)
            .onReceive(NotificationCenter.default.publisher(for:sourceChanged)) { note in
                guard enabled, focused, let view=note.object as? SourceTextView else { return }
                session.changed(view)
            }
            .safeAreaInset(edge:.bottom,spacing:0) {
                if enabled && !choices.isEmpty {
                    HStack(spacing:6) {
                        ScrollView(.horizontal,showsIndicators:false) {
                            HStack {
                                ForEach(choices) { item in
                                    Button(item.name) { session.insert(item,preferences:preferences,source:$text) }
                                        .buttonStyle(.bordered)
                                        .help(preferences.snippets[item.id] ?? item.snippet)
                                        .contextMenu { Button("Edit suggestion…") { edit=item } }
                                }
                            }
                        }
                        Menu {
                            ForEach(choices) { item in Button(item.name) { edit=item } }
                        } label: { Label("Edit suggestions",systemImage:"pencil") }
                        #if os(macOS)
                        .menuStyle(.borderlessButton)
                        #endif
                        .fixedSize()
                        Button("Dismiss suggestions",systemImage:"xmark") { session.match=nil }
                    }
                    .font(.body).labelStyle(.iconOnly).padding(6).background(.bar)
                }
            }
            .sheet(item:$edit) { SuggestionEditor(item:$0) }
    }
}

private struct SuggestionEditor: View {
    let item:SyntaxItem
    @Environment(\.dismiss) private var dismiss
    @AppStorage("completionPreferences") private var data=Data()
    @State private var snippet=""
    @State private var visible=true

    var body:some View {
        NavigationStack {
            VStack(alignment:.leading) {
                Text(item.group).font(.caption)
                Text(item.name).font(.headline)
                Toggle("Show when typing",isOn:$visible)
                TextEditor(text:$snippet).font(.body.monospaced()).border(.secondary)
                Button("Restore default") { snippet=item.snippet; visible=true }
            }.padding().navigationTitle("Edit suggestion")
            .toolbar {
                ToolbarItem(placement:.cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement:.confirmationAction) {
                    Button("Save") {
                        var prefs=SuggestionPreferences.read(data)
                        prefs.snippets[item.id] = snippet==item.snippet ? nil : snippet
                        if visible { prefs.hidden.remove(item.id) } else { prefs.hidden.insert(item.id) }
                        if let encoded=try? JSONEncoder().encode(prefs) { data=encoded }
                        dismiss()
                    }.disabled(snippet.isEmpty)
                }
            }
        }.frame(minWidth:290,minHeight:320)
        .onAppear {
            let prefs=SuggestionPreferences.read(data)
            snippet=prefs.snippets[item.id] ?? item.snippet
            visible = !prefs.hidden.contains(item.id)
        }
    }
}

struct SyntaxGlossary: View {
    let source:String
    @Environment(\.dismiss) private var dismiss
    @AppStorage("typingSuggestions") private var enabled=true
    @AppStorage("completionPreferences") private var settings=Data()
    @State private var search=""
    @State private var edit:SyntaxItem?

    var body:some View {
        let prefs=SuggestionPreferences.read(settings)
        let items=SyntaxGuide.catalog(source).filter {
            search.isEmpty || $0.name.localizedCaseInsensitiveContains(search) ||
            $0.group.localizedCaseInsensitiveContains(search) || $0.snippet.localizedCaseInsensitiveContains(search)
        }
        NavigationStack {
            List {
                Toggle("Show suggestions while typing",isOn:$enabled)
                Text("Type three backticks for blocks, a backslash for mathematics, or a letter after csl: or type:. Choose any entry below to edit or hide it.")
                ForEach(items) { item in
                    Button { edit=item } label: {
                        VStack(alignment:.leading,spacing:3) {
                            Text(item.group+(prefs.hidden.contains(item.id) ? " · Hidden" : "")).font(.caption).foregroundStyle(.secondary)
                            Text(item.name).font(.headline)
                            Text(verbatim:prefs.snippets[item.id] ?? item.snippet).font(.body.monospaced()).textSelection(.enabled)
                        }.frame(maxWidth:.infinity,alignment:.leading).padding(.vertical,4).contentShape(Rectangle())
                    }.buttonStyle(.plain)
                }
            }
            .searchable(text:$search,prompt:"Find a block, symbol or setting")
            .navigationTitle("Syntax glossary")
            .toolbar { Button("Done") { dismiss() } }
            .sheet(item:$edit) { SuggestionEditor(item:$0) }
        }.frame(minWidth:300,idealWidth:540,minHeight:360,idealHeight:580)
    }
}
