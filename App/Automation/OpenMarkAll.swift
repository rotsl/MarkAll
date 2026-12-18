// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import AppIntents

struct OpenMarkAll: AppIntent {
    static var title: LocalizedStringResource = "Open MarkAll"
    static var openAppWhenRun = true
    func perform() async throws -> some IntentResult { .result() }
}
