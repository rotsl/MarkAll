<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Security

MarkAll treats every imported document and embedded asset as untrusted
input. The renderer is sandboxed; the native bridge is validated; and a
strict Content Security Policy blocks remote resources.

## Threat model

MarkAll assumes that any `.ma`, `.md`, `.mw`, `.mapack`, image, SVG, or
data file you open may be hostile. The application defends against:

- Cross-site scripting and arbitrary JavaScript execution.
- Unsafe HTML and malicious SVG (scripts, foreign objects, external
  references).
- Path traversal and Zip Slip in archive extraction.
- Archive decompression bombs.
- Excessive resource usage (unbounded computation, memory, or files).
- Symlink attacks.
- Unsafe file references.
- Unsafe native bridge messages.
- Command injection through CLI inputs.
- Malicious metadata.
- Unsafe mathematical expressions.
- Prototype pollution.
- Untrusted plugin execution.
- Recursive transclusion loops.

## Sanitisation

HTML passes through an allowlist sanitiser before rendering. SVG is stripped
of scripts, event handlers, and external references. The CSP blocks every
remote source by default:

```
default-src 'none';
script-src 'self' 'wasm-unsafe-eval';
media-src data: blob:;
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self';
connect-src 'none';
frame-src 'none';
object-src 'none';
base-uri 'none';
form-action 'none';
```

## Native bridge

The native-to-WebKit bridge validates every message. Unauthorised bridge
operations are rejected. JavaScript in the renderer cannot access the
filesystem, the network, or arbitrary native APIs.

## Least privilege

MarkAll requests the minimum entitlements required to read and write the
documents you choose. It does not request full disk access, network
entitlements, or microphone/camera access.

## Reporting a vulnerability

Report security issues privately to the maintainer through the GitHub
security advisory feature at
<https://github.com/rotsl/MarkAll/security/advisories/new>. Do not open a
public issue for security problems.
