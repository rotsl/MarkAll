// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import UniformTypeIdentifiers

struct GraphView: View {
    @ObservedObject var workspace: WorkspaceStore
    let open: (URL) -> Void
    @State private var selectedDocument: WorkspaceDocument?
    @State private var showingWorkspacePicker = false
    @State private var search = ""
    @State private var inspector = false
    @State private var workspaceError: String?

    @State private var expanded = false

    private var filteredDocuments: [WorkspaceDocument] {
        let matches = workspace.documents.filter {
            search.isEmpty ||
            $0.title.localizedCaseInsensitiveContains(search) ||
            $0.relativePath.localizedCaseInsensitiveContains(search) ||
            $0.source.localizedCaseInsensitiveContains(search)
        }
        var degree = [String:Int]()
        for edge in workspace.graph.edges {
            degree[edge.from, default:0] += 1
            degree[edge.to, default:0] += 1
        }
        return matches.sorted { degree[$0.relativePath, default:0] > degree[$1.relativePath, default:0] }
    }

    var body: some View {
        let matches = filteredDocuments
        VStack(spacing: 8) {
            HStack {
                Button("Workspace", systemImage: "folder") { showingWorkspacePicker = true }
                Button(expanded ? "Fit Graph" : "Expand Labels", systemImage: expanded ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right") {
                    expanded.toggle()
                }
                Button("Relationships", systemImage: "list.bullet") { inspector = true }
                Button("Refresh", systemImage: "arrow.clockwise") { workspace.reload() }
                    .disabled(workspace.rootURL == nil)
                if selectedDocument != nil {
                    Button("Graph", systemImage: "point.3.connected.trianglepath.dotted") { selectedDocument = nil }
                }
            }
            .labelStyle(.iconOnly)
            .padding(.top, 8)
            TextField("Filter workspace graph", text: $search).textFieldStyle(.roundedBorder).padding(.horizontal)
                .onChange(of:search) { _,_ in selectedDocument = nil }
            if let selected = selectedDocument {
                ScrollView {
                    DocumentDetailView(document:selected, workspace:workspace, open:open)
                }
            } else if !matches.isEmpty {
                WorkspaceGraphCanvas(
                    documents: matches,
                    edges: workspace.graph.edges,
                    selection: $selectedDocument,
                    expanded: expanded,
                    open: open
                )
                .id(search + String(expanded) + String(workspace.generation))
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
        .onChange(of:workspace.rootURL) { _,_ in selectedDocument = nil; search = "" }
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

// Compute a deterministic layout once per index or filter change. During a
// drag the canvas only projects points and draws links, without a solver.
private struct Network {
    struct Link { let from: Int; let to: Int }
    var points: [CGPoint]
    var links: [Link]
    var outgoing: [Set<Int>]
    var incoming: [Set<Int>]

    init(_ docs: [WorkspaceDocument], _ edges: [WorkspaceGraph.Edge]) {
        let ids = Dictionary(uniqueKeysWithValues: docs.enumerated().map { ($1.relativePath,$0) })
        var targets = Array(repeating:Set<Int>(), count:docs.count)
        var sources = targets
        var pairs = [Link]()
        for edge in edges where edge.type == "linksTo" {
            guard let a = ids[edge.from], let b = ids[edge.to], targets[a].insert(b).inserted else { continue }
            sources[b].insert(a)
            pairs.append(Link(from:a,to:b))
        }
        outgoing = targets
        incoming = sources
        links = pairs
        points = docs.indices.map { i in
            let angle = Double(i)*2.399963
            let radius = sqrt(Double(i)/Double(max(1,docs.count)))
            return CGPoint(x:radius*cos(angle),y:radius*sin(angle))
        }
    }

    func settled() -> [CGPoint] {
        var p = points
        guard p.count > 1, p.count <= 400 else { return p }
        let gap = 1.25/sqrt(Double(p.count))
        for step in 0..<70 {
            if Task.isCancelled { return [] }
            var delta = p.map { CGPoint(x:-$0.x*0.06,y:-$0.y*0.06) }
            for i in p.indices {
                for j in 0..<i {
                    let dx=p[i].x-p[j].x, dy=p[i].y-p[j].y
                    let push=gap*gap*0.12/max(0.0001,dx*dx+dy*dy)
                    delta[i].x += dx*push; delta[i].y += dy*push
                    delta[j].x -= dx*push; delta[j].y -= dy*push
                }
            }
            for link in links {
                let a=link.from, b=link.to
                let dx=p[b].x-p[a].x, dy=p[b].y-p[a].y
                let pull=0.11*(1-gap/max(0.001,hypot(dx,dy)))
                delta[a].x += dx*pull; delta[a].y += dy*pull
                delta[b].x -= dx*pull; delta[b].y -= dy*pull
            }
            for i in p.indices {
                let speed=min(0.4,(0.09-Double(step)*0.0012)/max(0.001,hypot(delta[i].x,delta[i].y)))
                p[i].x += delta[i].x*speed
                p[i].y += delta[i].y*speed
            }
        }
        let r=max(0.01,p.map { max(abs($0.x),abs($0.y)) }.max() ?? 1)
        return p.map { CGPoint(x:$0.x/r,y:$0.y/r) }
    }
}

struct WorkspaceGraphCanvas: View {
    let documents: [WorkspaceDocument]
    let edges: [WorkspaceGraph.Edge]
    @Binding var selection: WorkspaceDocument?
    let expanded: Bool
    let open: (URL) -> Void
    @State private var focus: Int?
    @State private var inspectOnly = false
    @State private var layout: [CGPoint] = []
    @State private var dragged: [Int:CGPoint] = [:]
    @State private var zoom: CGFloat = 1
    @GestureState private var magnification: CGFloat = 1
    @State private var offset = CGSize.zero
    @GestureState private var pan = CGSize.zero

    private func limit(_ n:CGFloat) -> CGFloat { min(8,max(0.5,n)) }

    var body: some View {
        let graph = Network(documents,edges)
        VStack(spacing:4) {
            HStack {
                Button(inspectOnly ? "Open notes on tap" : "Inspect links on tap", systemImage:inspectOnly ? "point.3.connected.trianglepath.dotted" : "doc.text") {
                    inspectOnly.toggle()
                }
                .help(inspectOnly ? "Inspecting links. Switch to opening notes" : "Opening notes. Switch to inspecting links")
                Button("Zoom out", systemImage:"minus.magnifyingglass") { zoom=limit(zoom/1.35) }
                Button("Fit", systemImage:"scope") { zoom=1; offset = .zero; dragged.removeAll(); focus=nil }
                Button("Zoom in", systemImage:"plus.magnifyingglass") { zoom=limit(zoom*1.35) }
                Spacer()
                Text("\(documents.count) notes · \(graph.links.count) links").font(.caption)
            }.labelStyle(.iconOnly).padding(.horizontal)
            GeometryReader { geo in
                let size=geo.size
                let scale=limit(zoom*magnification)*(expanded ? 1.7 : 1)
                let centre = CGPoint(x:size.width/2+offset.width+pan.width, y:size.height/2+offset.height+pan.height)
                let sx:CGFloat = max(1,size.width/2-60)*scale
                let sy:CGFloat = max(1,size.height/2-36)*scale
                let points = documents.indices.map { i -> CGPoint in
                    let point=dragged[i] ?? (layout.indices.contains(i) ? layout[i] : graph.points[i])
                    return CGPoint(x:centre.x+point.x*sx,y:centre.y+point.y*sy)
                }
                ZStack(alignment:.topLeading) {
                    Canvas { context, _ in
                        for edge in graph.links {
                            let active = focus == nil || focus == edge.from || focus == edge.to
                            let color:Color = focus == edge.from ? .orange : .accentColor
                            drawArrow(&context,points[edge.from],points[edge.to],color.opacity(active ? 0.8 : 0.13),edge.from == edge.to)
                        }
                    }
                    .contentShape(Rectangle())
                    .onTapGesture { focus=nil }
                    .gesture(DragGesture().updating($pan) { value,state,_ in state=value.translation }
                        .onEnded { offset.width += $0.translation.width; offset.height += $0.translation.height })
                    ForEach(documents.indices,id:\.self) { i in
                        let active = focus == nil || focus == i || graph.outgoing[i].contains(focus ?? -1) || graph.incoming[i].contains(focus ?? -1)
                        let radius:CGFloat = focus == i ? 10 : 6
                        Button {
                            let note = documents[i]
                            if inspectOnly || !FileManager.default.isReadableFile(atPath:note.url.path) {
                                focus = focus == i ? nil : i
                            } else {
                                open(note.url)
                            }
                        } label: {
                            Circle().fill(focus == i ? Color.orange : Color.accentColor)
                                .frame(width:radius*2,height:radius*2)
                                .overlay(Circle().stroke(.background,lineWidth:1))
                                .frame(width:32,height:32).contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .overlay(alignment:.bottom) {
                            if expanded || documents.count <= 12 || focus == i || (focus != nil && active) || scale>2 {
                                Text(documents[i].title.components(separatedBy:" - ").last ?? documents[i].title)
                                    .font(.caption).lineLimit(1).truncationMode(.middle)
                                    .padding(2).background(.background,in:RoundedRectangle(cornerRadius:4))
                                    .frame(width:108).fixedSize().offset(y:15).allowsHitTesting(false)
                            }
                        }
                        .contextMenu {
                            Button("Open document") { open(documents[i].url) }
                            Button("Inspect links") { focus=i }
                            Button("Details") { selection=documents[i] }
                        }
                        .accessibilityAction(named:"Inspect links") { focus=i }
                        .accessibilityLabel(documents[i].title)
                        .accessibilityValue("\(graph.incoming[i].count) backlinks, \(graph.outgoing[i].count) outgoing")
                        .help(documents[i].title)
                        .opacity(active ? 1 : 0.28)
                        .position(points[i])
                        .simultaneousGesture(DragGesture(minimumDistance:4,coordinateSpace:.named("network"))
                            .onChanged { value in
                                focus=i
                                dragged[i]=CGPoint(x:(value.location.x-size.width/2-offset.width)/sx,
                                                   y:(value.location.y-size.height/2-offset.height)/sy)
                            })
                    }
                }
                .coordinateSpace(name:"network")
                .clipped()
                .simultaneousGesture(MagnifyGesture().updating($magnification) { value,state,_ in state=value.magnification }
                    .onEnded { zoom=limit(zoom*$0.magnification) })
            }
            if let i=focus, documents.indices.contains(i) {
                HStack {
                    Text(documents[i].title).lineLimit(1).font(.headline)
                    Spacer()
                    Button("Details") { selection=documents[i] }
                    Button("Open") { open(documents[i].url) }
                }.padding(.horizontal)
                ScrollView(.horizontal) {
                    HStack {
                        ForEach(graph.outgoing[i].sorted(),id:\.self) { j in
                            Button("→ "+documents[j].title) { focus=j }
                        }
                        ForEach(graph.incoming[i].sorted(),id:\.self) { j in
                            Button("← "+documents[j].title) { focus=j }
                        }
                    }.padding(.horizontal)
                }.buttonStyle(.bordered)
            } else {
                Text(inspectOnly ? "Tap a node to inspect links. Drag to move or pan." : "Tap a node to open it. Hold or right-click to inspect links.").font(.caption)
            }
        }
        .task {
            let worker=Task.detached(priority:.userInitiated) { graph.settled() }
            let result=await withTaskCancellationHandler(operation:{await worker.value},onCancel:{worker.cancel()})
            if !Task.isCancelled { layout=result }
        }
    }

    private func drawArrow(_ context: inout GraphicsContext,_ a:CGPoint,_ b:CGPoint,_ color:Color,_ loop:Bool) {
        var path=Path()
        if loop {
            path.addEllipse(in:CGRect(x:a.x-10,y:a.y-23,width:20,height:20))
            context.stroke(path,with:.color(color))
            return
        }
        let length=hypot(b.x-a.x,b.y-a.y)
        guard length>18 else { return }
        let dx=(b.x-a.x)/length,dy=(b.y-a.y)/length
        func point(_ distance:CGFloat,_ side:CGFloat) -> CGPoint {
            CGPoint(x:a.x+dx*distance-dy*side,y:a.y+dy*distance+dx*side)
        }
        let tip=point(length-10,3)
        path.move(to:point(7,3))
        path.addLine(to:tip)
        context.stroke(path,with:.color(color),lineWidth:1.4)
        var head=Path()
        head.move(to:tip)
        head.addLine(to:point(length-17,-0.5))
        head.addLine(to:point(length-17,6.5))
        head.closeSubpath()
        context.fill(head,with:.color(color))
    }
}

struct DocumentDetailView: View {
    let document: WorkspaceDocument
    let workspace: WorkspaceStore
    let open: (URL) -> Void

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
            Button("Open Document") { open(document.url) }
            Divider()
            Group {
                Text("Backlinks").font(.headline)
                if backlinks.isEmpty {
                    Text("No backlinks").foregroundStyle(.secondary)
                } else {
                    ForEach(backlinks, id: \.self) { edge in
                        if let source = workspace.documents.first(where: { $0.relativePath == edge.from }) {
                            VStack(alignment: .leading) {
                                Button(source.title) { open(source.url) }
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
                        if let target = workspace.documents.first(where:{ $0.relativePath == edge.to }) {
                            Button(target.title) { open(target.url) }
                        }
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
