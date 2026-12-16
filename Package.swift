// swift-tools-version: 5.9
// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import PackageDescription

let package = Package(
  name: "MarkAllCore",
  platforms: [
    .macOS(.v14),
    .iOS(.v17),
  ],
  products: [
    .library(name: "MarkAllCore", targets: ["MarkAllCore"]),
  ],
  targets: [
    .target(
      name: "MarkAllCore",
      path: "Sources/MarkAllCore"
    ),
    .testTarget(
      name: "MarkAllCoreTests",
      dependencies: ["MarkAllCore"],
      path: "Tests/MarkAllCoreTests"
    ),
  ]
)
