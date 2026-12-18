// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

document$.subscribe(() => {
  const header = document.querySelector(".md-header__inner");
  if (!(header instanceof HTMLElement) || header.querySelector("#markall-downloads")) {
    return;
  }

  const downloads = document.createElement("details");
  downloads.id = "markall-downloads";
  downloads.className = "markall-downloads";

  const summary = document.createElement("summary");
  summary.textContent = "Downloads · 0.2.0";
  downloads.append(summary);

  const menu = document.createElement("div");
  menu.className = "markall-downloads__menu";
  menu.setAttribute("aria-label", "Download options");

  const groups = [
    ["Mac · Universal", [
      ["macOS disk image (.dmg)", "MarkAll-macOS.dmg"],
      ["macOS app (.zip)", "MarkAll-macOS.zip"],
    ]],
    ["iPhone and iPad", [
      ["Device app (.ipa)", "MarkAll-iOS.ipa"],
      ["Xcode archive (.xcarchive.zip)", "MarkAll-iOS.xcarchive.zip"],
      ["Simulator · Apple silicon (.zip)", "MarkAll-iOS-Simulator-arm64.zip"],
    ]],
    ["Rust · Apple silicon", [
      ["Mac app (.zip)", "markall-macos-0.2.0-arm64.zip"],
      ["Terminal launcher (.tar.gz)", "markall-macos-0.2.0-arm64.tar.gz"],
      ["Cargo source (.crate)", "markall-macos-0.2.0.crate"],
    ]],
    ["Resources", [
      ["Example workspace (.zip)", "MarkAll-Examples.zip"],
      ["SHA-256 checksums (.txt)", "SHA256SUMS.txt"],
    ]],
  ];
  for (const [title, files] of groups) {
    const heading = document.createElement("strong");
    heading.textContent = title;
    menu.append(heading);
    for (const [label, filename] of files) {
      const link = document.createElement("a");
      link.href = "/MarkAll/downloads/" + filename;
      link.download = filename;
      link.textContent = label;
      menu.append(link);
    }
  }
  const notice = document.createElement("p");
  notice.className = "markall-downloads__notice";
  notice.textContent = "Swift builds are unsigned. The Rust app is ad hoc signed and has no Apple notarization.";
  menu.append(notice);
  downloads.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      downloads.open = false;
      summary.focus();
    }
  });
  document.addEventListener("pointerdown", (event) => {
    if (downloads.open && !downloads.contains(event.target)) downloads.open = false;
  });
  downloads.append(menu);
  header.append(downloads);
});
