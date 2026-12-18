// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Foundation

struct SyntaxItem: Identifiable, Hashable {
    let group: String
    let name: String
    let snippet: String
    var id: String { group + "/" + name }
    init(_ group: String, _ name: String, _ snippet: String) {
        self.group = group
        self.name = name
        self.snippet = snippet
    }
}

struct SyntaxMatch {
    let range: NSRange
    let items: [SyntaxItem]
}

enum SyntaxGuide {
    static let fences: [SyntaxItem] = [
        ("graphviz","digraph Study { Input -> Analysis -> Result }"),
        ("mermaid","flowchart LR\n  A[Input] --> B[Analysis] --> C[Result]"),
        ("markwhen","2027-01-04: Start study\n2027-01-05 / 2027-01-08: Measure"),
        ("html","<section><h2>Results</h2><p>Observations</p></section>"),
        ("plot","type: function\nfunction: sin(x)\ndomain: [0, 6.28]\nxlabel: Time (s)\nylabel: Amplitude"),
        ("slider","t: 0..10 step 0.1"),
        ("computed","N0 = 1000\nlambda = 0.05\nN = N0 * exp(-lambda * t)"),
        ("math",#"\int_0^1 x^2\,dx = \frac{1}{3}"#),
        ("timeline","2027-01-04: Collect samples\n2027-01-08: Review"),
        ("calendar","2027-01-04T09:00:00Z: Meeting"),
        ("gantt","A: Prepare (2d) start 2027-01-04\nB: Measure (3d) after A"),
        ("csv","time,value\n0,10\n1,8"),
        ("json","[{\"time\":0,\"value\":10},{\"time\":1,\"value\":8}]"),
        ("yaml","title: Experiment\nsamples: 12"),
        ("vega",#"{"data": [], "marks": []}"#),
        ("vega-lite",#"{"mark":"point","data":{"values":[]}}"#),
        ("plotly",#"{"data":[{"x":[1,2],"y":[2,4]}]}"#),
        ("typst","= Results\n#emph[Observations]")
    ].map { SyntaxItem("Blocks",$0.0,"```"+$0.0+"\n"+$0.1+"\n```") }

    static let code = ["python","swift","rust","javascript","typescript","bash","sql","r","julia","cpp","java","css","xml","toml"].map {
        SyntaxItem("Code",$0,"```"+$0+"\n\n```")
    }
    static let plots = "function scatter line bar histogram box heatmap contour polar parametric roc precision-recall confusion-matrix density ecdf regression residual correlation learning-curve"
        .split(separator:" ").map { SyntaxItem("Plot types",String($0),String($0)) }
    static let styles = ["apa","ieee","mla","chicago","nature","custom.csl"].map { SyntaxItem("Citation styles",$0,$0) }
    static let fields = [
        SyntaxItem("Metadata","csl:","csl: apa"),
        SyntaxItem("Metadata","bibliography:","bibliography: references.bib"),
        SyntaxItem("Metadata","macros:","macros:\n  \\R: \\mathbb{R}\n  \\vec: \\mathbf{#1}"),
        SyntaxItem("Metadata","title:","title: Study"),
        SyntaxItem("Metadata","author:","author: Research group"),
        SyntaxItem("Metadata","columns:","columns: 2")
    ]
    static let plotFields = ["type: function","function: sin(x)","domain: [0, 10]","range: [0, 1]","xlabel: Time (s)","ylabel: Amplitude","title: Experiment","samples: 500","log_x: true","log_y: true","error_bars: 2","data: |\n  1,2\n  2,3","parametric_x: cos(t)","parametric_y: sin(t)","color: #217bb2","marker: circle"].map {
        SyntaxItem("Plot settings",String($0.prefix(while: { $0 != ":" }))+":",$0)
    }
    static let math: [SyntaxItem] = {
        let names = "alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi omicron pi varpi rho varrho sigma varsigma tau upsilon phi varphi chi psi omega Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho Sigma Tau Upsilon Phi Chi Psi Omega infty pm mp times cdot div approx equiv leq geq neq partial nabla forall exists in notin subseteq cup cap rightarrow to implies sin cos tan exp log ln"
        var result = names.split(separator:" ").map { SyntaxItem("Mathematics",String($0),"\\"+$0) }
        result.append(SyntaxItem("Mathematics","subscript","_{1}"))
        result.append(SyntaxItem("Mathematics","superscript","^{x}"))
        for name in ["pmatrix","bmatrix","vmatrix","matrix","cases","aligned"] {
            result.append(SyntaxItem("Mathematics",name,"\\begin{"+name+"}\na & b \\\\\nc & d\n\\end{"+name+"}"))
        }
        for (name,value) in [("frac",#"\frac{a}{b}"#),("sqrt",#"\sqrt{x}"#),("sum",#"\sum_{i=1}^{n} x_i"#),
                             ("int",#"\int_a^b f(x)\,dx"#),("lim",#"\lim_{x \to 0}"#),("vec",#"\vec{v}"#),
                             ("mathbb",#"\mathbb{R}"#),("mathbf",#"\mathbf{v}"#),("hat",#"\hat{x}"#),
                             ("bar",#"\bar{x}"#),("begin",#"\begin{aligned}a &= b\end{aligned}"#)] {
            result.append(SyntaxItem("Mathematics",name,value))
        }
        return result
    }()
    static let markdown = [
        SyntaxItem("Markdown","Heading","# Heading"),
        SyntaxItem("Markdown","Checkbox","- [ ] Task"),
        SyntaxItem("Markdown","Image","![Description](assets/pipeline.svg)"),
        SyntaxItem("Markdown","Link","[Read more](Notes.ma)"),
        SyntaxItem("Markdown","Workspace link","[[Notes|Read more]]"),
        SyntaxItem("Markdown","Table","| Time | Value |\n| --- | --- |\n| 0 | 1 |"),
        SyntaxItem("Markdown","Inline math","$\\lambda$"),
        SyntaxItem("Markdown","Display math","$$\n\\lambda = 0.05\n$$"),
        SyntaxItem("Markdown","Page break","<!-- pagebreak -->")
    ]
    static let citation = SyntaxItem("Front matter","csl:","---\nbibliography: references.bib\ncsl: apa\n---")

    static func macros(_ source: String) -> [SyntaxItem] {
        guard source.hasPrefix("---") else { return [] }
        var inside = false
        var result = [SyntaxItem]()
        for line in source.prefix(32768).split(whereSeparator:\.isNewline).dropFirst() {
            if line == "---" { break }
            if !line.hasPrefix(" ") && !line.hasPrefix("\t") {
                inside = line.hasPrefix("macros:")
                continue
            }
            let parts=line.split(separator:":",maxSplits:1)
            guard inside, parts.count==2 else { continue }
            let command=parts[0].trimmingCharacters(in:.whitespaces)
            guard command.hasPrefix("\\"), !result.contains(where: { $0.name==command }) else { continue }
            let args=(1...9).filter { parts[1].contains("#"+String($0)) }.map { _ in "{x}" }.joined()
            result.append(SyntaxItem("Document macros",command,command+args))
        }
        return result
    }

    static func catalog(_ source: String) -> [SyntaxItem] {
        [macros(source),fences,[citation],fields,styles,plots,plotFields,markdown,math,code].flatMap { $0 }
    }

    // Use UTF-16 offsets to match the native text controls on both platforms.
    static func match(_ source:String, caret:Int) -> SyntaxMatch? {
        let text = source as NSString
        guard caret > 0, caret <= text.length else { return nil }
        let start=text.lineRange(for:NSRange(location:caret-1,length:0)).location
        let line=text.substring(with:NSRange(location:start,length:caret-start))
        guard !line.hasSuffix("\n"), !line.hasSuffix("\r") else { return nil }
        let trimmed=String(line.drop(while: { $0.isWhitespace }))
        func suggest(_ options:[SyntaxItem], _ prefix:String, _ token:String) -> SyntaxMatch? {
            let matches=options.filter {
                $0.name.trimmingCharacters(in:CharacterSet(charactersIn:"\\")).lowercased().hasPrefix(prefix.lowercased())
            }
            guard !matches.isEmpty else { return nil }
            return SyntaxMatch(range:NSRange(location:caret-token.utf16.count,length:token.utf16.count),items:matches)
        }
        if trimmed.hasPrefix("```") || trimmed.hasPrefix("~~~") {
            let symbol=String(trimmed.prefix(3))
            let body=String(trimmed.dropFirst(3))
            guard !body.contains(" ") else { return nil }
            let before=text.substring(to:start)
            let count=before.split(whereSeparator:\.isNewline).filter { $0.trimmingCharacters(in:.whitespaces).hasPrefix(symbol) }.count
            guard count.isMultiple(of:2) else { return nil }
            return suggest(fences+(!before.hasPrefix("---") ? [citation] : [])+code,body,trimmed)
        }
        for (key,items) in [("csl:",styles),("type:",plots)] where trimmed.lowercased().hasPrefix(key) {
            let value=String(trimmed.dropFirst(key.count).drop(while: { $0.isWhitespace }))
            return suggest(items,value,value)
        }
        let word=String(line.reversed().prefix { $0.isLetter || $0=="_" }.reversed())
        let previous=line.dropLast(word.count)
        if previous.last=="\\" {
            return suggest(macros(source)+math,word,"\\"+word)
        }
        if previous.hasSuffix("\\begin{") {
            return suggest(math.filter { $0.snippet.hasPrefix("\\begin{") },word,"\\begin{"+word)
        }
        guard !word.isEmpty else { return nil }
        if word==trimmed, let options=suggest(fields+plotFields,word,word) {
            let prefix=text.substring(to:start)
            let insideHeader=prefix.hasPrefix("---") && !prefix.contains("\n---")
            let inPlot=prefix.split(whereSeparator:\.isNewline).last(where:{ $0.hasPrefix("```") || $0.hasPrefix("~~~") })?.hasSuffix("plot")==true
            if insideHeader { return suggest(fields,word,word) }
            if inPlot { return suggest(plotFields,word,word) }
            if word.count>1 && "csl".hasPrefix(word.lowercased()) { return options }
        }
        guard word.count>=2 else { return nil }
        return suggest(macros(source)+math,word,word)
    }
}
