// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0
//
// MathJax v3 configuration. Loaded as an EXTERNAL script before
// mathjax-tex-svg.js so it is allowed under the host page's CSP
// (script-src 'self'; inline scripts are blocked, so the config cannot
// live in a <script> tag in renderer.html).
//
// This file's sole job is to set window.MathJax before the MathJax bundle
// runs. MathJax reads window.MathJax at load time and configures itself.

window.MathJax = {
  tex: {
    // Recognise all of MarkAll's math delimiters.
    inlineMath: [
      ['$', '$'],
      ['\\(', '\\)'],
    ],
    displayMath: [
      ['$$', '$$'],
      ['\\[', '\\]'],
    ],
    // Allow \begin{...} environments (align, cases, matrix, ...).
    processEscapes: true,
    processEnvironments: true,
    // Dollar signs that are not math (e.g. currency) survive if escaped \$.
    processRefs: true,
  },
  svg: {
    // Use local font cache; no remote font fetch (CSP forbids it anyway).
    fontCache: 'local',
  },
  options: {
    // No menu on right-click inside the preview pane.
    enableMenu: false,
    renderActions: { addMenu: [] },
    // Never typeset inside code blocks, scripts, styles, etc. This protects
    // fenced code (which may legitimately contain $ or \) while letting math
    // in prose, headings, and the `.math` wrappers render.
    skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option', 'kbd', 'samp', 'var'],
    ignoreHtmlClass: 'nomath',
  },
  startup: {
    // Do not auto-typeset on startup; the bridge calls typesetPromise() after
    // each source render. (MathJax v3 uses startup.typeset, not the v2-style
    // skipStartupTypeset option.)
    typeset: false,
  },
};
