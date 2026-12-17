// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

(() => {
  if (location.origin !== "https://rotsl.automatorpi.uk" ||
      !location.pathname.startsWith("/MarkAll/")) return;

  const site = "https://markall.goatcounter.com";
  const options = { credentials: "omit", referrerPolicy: "no-referrer" };
  // Group every guide under one path so a session counts once across the site.
  const total = fetch(site + "/count?p=/MarkAll/", { ...options, mode: "no-cors", cache: "no-store" })
    .catch(() => {})
    .then(() => fetch(site + "/counter/TOTAL.json", options))
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);

  document$.subscribe(async () => {
    const data = await total;
    const footer = document.querySelector(".md-footer-meta__inner");
    if (!footer || !data || footer.querySelector(".markall-visits")) return;
    const value = String(data.count_unique).replace(/,/g, "");
    if (!/^\d+$/.test(value)) return;

    const link = document.createElement("a");
    link.className = "markall-visits";
    link.href = "/MarkAll/privacy/#documentation-website";
    link.textContent = Number(value).toLocaleString("en-GB") +
      (value === "1" ? " visit" : " visits");
    link.title = "How documentation visits are counted";
    footer.append(link);
  });
})();
