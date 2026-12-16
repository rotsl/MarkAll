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
  summary.textContent = "Downloads";
  downloads.append(summary);

  const menu = document.createElement("div");
  menu.className = "markall-downloads__menu";
  menu.setAttribute("aria-label", "Download options");

  const releases = document.createElement("a");
  releases.href = "/MarkAll/downloads/MarkAll-macOS.dmg";
  releases.download = "MarkAll-macOS.dmg";
  releases.textContent = "macOS DMG";

  const iosReleases = document.createElement("a");
  iosReleases.href = "/MarkAll/downloads/MarkAll-iOS.ipa";
  iosReleases.download = "MarkAll-iOS.ipa";
  iosReleases.textContent = "iPhone / iPad IPA";

  const notice = document.createElement("p");
  notice.className = "markall-downloads__notice";
  notice.textContent =
    "Downloads are served directly from this site. Packages are unsigned; sign them with your own Apple Developer credentials before installing.";

  menu.append(releases, iosReleases, notice);
  downloads.append(menu);
  header.append(downloads);
});
