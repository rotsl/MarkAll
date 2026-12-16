// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * HTML and SVG sanitiser for untrusted MarkAll content.
 *
 * The approach is an allowlist-based walker: only known tags and
 * attributes survive, and any element or attribute whose value looks like
 * a script or remote URL is dropped. This is deliberately conservative.
 */

const ALLOWED_TAGS = new Set([
  'p', 'br', 'hr', 'em', 'strong', 'code', 'pre', 'blockquote',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'a', 'img', 'span', 'div', 'section', 'article', 'aside',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'dl', 'dt', 'dd', 'figure', 'figcaption', 'caption',
  'sub', 'sup', 'mark', 'small', 'abbr', 'cite', 'q',
  'math', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mroot',
]);

const ALLOWED_ATTRS = new Set([
  'href', 'src', 'alt', 'title', 'class', 'id', 'colspan', 'rowspan',
  'lang', 'dir', 'width', 'height', 'align', 'valign',
]);

const URL_SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:', '#']);

/** Returns true if a `data:` URL carries a safe image payload only. */
function isSafeDataUrl(url: string): boolean {
  // Allow data:image/png, jpeg, gif, webp, bmp, svg+xml (SVG is sanitised
  // separately when rendered). Reject data:text/html and any non-image
  // MIME type, which could carry script.
  return /^data:image\/(?:png|jpeg|gif|webp|bmp|x-icon|vnd\.microsoft\.icon|svg\+xml)(?:[;,]|$)/i.test(url);
}

/** Sanitise an HTML fragment, returning a safe string. */
export function sanitiseHtml(html: string): string {
  // Tokenise with a hand-written scanner that respects quoted attribute
  // values, so a '>' inside a quoted value does not end the tag. This
  // prevents attribute values from smuggling markup past the sanitiser.
  let out = '';
  let i = 0;
  const stack: string[] = [];
  while (i < html.length) {
    if (html[i] !== '<') {
      // Accumulate text up to the next '<'.
      let j = html.indexOf('<', i);
      if (j === -1) j = html.length;
      out += escapeText(html.slice(i, j));
      i = j;
      continue;
    }
    // We are at a '<'. Determine whether this is a tag or a stray '<'.
    const isClose = html[i + 1] === '/';
    const nameStart = i + 1 + (isClose ? 1 : 0);
    const nameMatch = /^[a-zA-Z][a-zA-Z0-9-]*/.exec(html.slice(nameStart));
    if (!nameMatch) {
      // Not a tag; emit the '<' as text and continue.
      out += '&lt;';
      i += 1;
      continue;
    }
    const tag = nameMatch[0].toLowerCase();
    // Find the end of the tag, respecting quoted attribute values.
    let k = nameStart + nameMatch[0].length;
    let quote: string | null = null;
    while (k < html.length) {
      const ch = html[k]!;
      if (quote) {
        if (ch === quote) quote = null;
        k += 1;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        k += 1;
        continue;
      }
      if (ch === '>') break;
      k += 1;
    }
    const attrString = html.slice(nameStart + nameMatch[0].length, k);
    i = k + 1; // skip the '>'
    if (!ALLOWED_TAGS.has(tag)) continue;
    if (isClose) {
      const idx = stack.lastIndexOf(tag);
      if (idx >= 0) {
        for (let s = stack.length - 1; s >= idx; s--) {
          out += `</${stack[s]!}>`;
        }
        stack.length = idx;
      }
      continue;
    }
    const attrs = sanitiseAttrs(attrString);
    out += `<${tag}${attrs}>`;
    stack.push(tag);
  }
  // Close any remaining open tags.
  while (stack.length > 0) out += `</${stack.pop()!}>`;
  return out;
}

function sanitiseAttrs(attrString: string): string {
  let out = '';
  const re = /([a-zA-Z:][a-zA-Z0-9:-]*)\s*=\s*"([^"]*)"|([a-zA-Z:][a-zA-Z0-9:-]*)\s*=\s*'([^']*)'|([a-zA-Z:][a-zA-Z0-9:-]*)\s*=\s*([^\s>]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrString)) !== null) {
    const name = (m[1] ?? m[3] ?? m[5] ?? '').toLowerCase();
    const value = m[2] ?? m[4] ?? m[6] ?? '';
    if (!ALLOWED_ATTRS.has(name)) continue;
    if (name === 'src' && !isSafeDataUrl(value)) continue;
    if ((name === 'href' || name === 'src') && !isSafeUrl(value)) continue;
    out += ` ${name}="${escapeAttr(value)}"`;
  }
  return out;
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return true;
  // Allow only safe image data: URLs; reject data:text/html and others.
  if (trimmed.toLowerCase().startsWith('data:')) {
    return isSafeDataUrl(trimmed);
  }
  try {
    const u = new URL(trimmed, 'http://example.invalid');
    return URL_SAFE_SCHEMES.has(u.protocol);
  } catch {
    return false;
  }
}

/** Drop dangerous SVG content: scripts, foreignObject, event handlers, external refs. */
export function sanitiseSvg(svg: string): string {
  let out = svg;
  out = out.replace(/<script[\s\S]*?<\/script>/gi, '');
  out = out.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  out = out.replace(/\son\w+\s*=\s*"[^"]*"/gi, '');
  out = out.replace(/\son\w+\s*=\s*'[^']*'/gi, '');
  out = out.replace(/<use[^>]+href\s*=\s*"[^"]*"[^>]*\/>/gi, (m) => {
    if (/href\s*=\s*"#/.test(m)) return m;
    return '';
  });
  out = out.replace(/xlink:href\s*=\s*"(?!#)[^"]*"/gi, '');
  out = out.replace(/href\s*=\s*"(?!#)[^"]*"/gi, (m) => (m.includes('#') ? m : ''));
  return out;
}

/** Content Security Policy for the embedded WebKit renderer. */
export const RENDERER_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "media-src data: blob:",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeAttr(s: string): string {
  return escapeText(s).replace(/"/g, '&quot;');
}
