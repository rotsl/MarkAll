<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Themes

MarkAll ships with a light and a dark theme, plus high-contrast variants
for accessibility. Themes follow the system appearance by default.

## Built-in themes

- **Graphite** — the default light theme: graphite text on ivory.
- **Graphite Dark** — the default dark theme.
- **High contrast** — maximised contrast for low-vision users.
- **Sepia** — warm paper background for long reading.

## Switching themes

Choose MarkAll → Preferences → Appearance, or use Cmd-Shift-T to cycle
themes. The graph, plot, and publication views all respect the current
theme.

## Custom themes

A theme is a `.json` file in
`~/Library/Application Support/MarkAll/Themes/`:

```json
{
  "name": "My Theme",
  "appearance": "light",
  "background": "#fafafa",
  "foreground": "#1a1a1a",
  "accent": "#0066cc",
  "heading": "#333333",
  "codeBackground": "#eeeeee"
}
```

Restart MarkAll (or reload preferences) to pick up a new theme file.

## Typography

Adjust the editor font, size, and line height in Preferences → Editor.
The reading view uses the system font by default; you can override with any
installed font.
