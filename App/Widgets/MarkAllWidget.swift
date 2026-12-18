// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import SwiftUI
import WidgetKit
import AppIntents

private struct Tip: TimelineEntry {
    let date: Date
    var example: (String,String) {
        let tips=[("Greek letters","lambda_1 → λ₁"),("Powers","x^2 → x²"),("Links","[[Lab notes]]"),("Tasks","- [ ] Review")]
        return tips[Calendar.current.component(.hour,from:date) % tips.count]
    }
}

private struct Tips: TimelineProvider {
    func placeholder(in context: Context) -> Tip { Tip(date:.now) }
    func getSnapshot(in context: Context, completion: @escaping (Tip)->Void) { completion(placeholder(in:context)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Tip>)->Void) {
        let start=Date.now
        let entries=(0..<6).map { Tip(date:start.addingTimeInterval(Double($0)*3600)) }
        completion(Timeline(entries:entries,policy:.atEnd))
    }
}

@main
struct MarkAllWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind:"MarkAllQuickReference",provider:Tips()) { entry in
            VStack(alignment:.leading,spacing:6) {
                Text("MarkAll").font(.headline.bold())
                Spacer(minLength:2)
                Text(entry.example.0).font(.caption)
                Text(entry.example.1).font(.system(.callout,design:.monospaced)).minimumScaleFactor(0.65)
                Spacer(minLength:2)
                Button(intent:OpenMarkAll()) { Label("Open",systemImage:"arrow.up.right") }
                    .buttonStyle(.borderedProminent).tint(.teal)
            }.frame(maxWidth:.infinity,alignment:.leading)
            .containerBackground(for:.widget) { Color.teal.opacity(0.12) }
        }
        .configurationDisplayName("MarkAll quick reference")
        .description("See a syntax tip and open MarkAll.")
        .supportedFamilies([.systemSmall,.systemMedium])
    }
}
