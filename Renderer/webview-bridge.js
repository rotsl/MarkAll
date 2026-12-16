// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

(function () {
  var root = document.getElementById('root');

  window.markall = {
    renderJSON: function (payload) {
      if (!payload || typeof payload.source !== 'string') {
        throw new TypeError('Expected a JSON payload with a string source.');
      }
      if (!root || !window.MarkAll || typeof window.MarkAll.renderHtml !== 'function') {
        throw new Error('The MarkAll browser renderer is unavailable.');
      }
      root.innerHTML = window.MarkAll.renderHtml(payload.source);
    }
  };

  if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.markall) {
    window.webkit.messageHandlers.markall.postMessage({ kind: 'ready' });
  }
})();
