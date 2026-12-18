<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Images and media

MarkAll supports local image, audio, and video references. Remote resources
are never fetched automatically.

## Images

```markdown
![Alt text](assets/figure1.png)
```

Supported formats: PNG, JPEG, WebP, GIF, SVG, TIFF (where the platform
supports it), and PDF figures. SVG is treated as untrusted: scripts and
external references are stripped before rendering.

## Image properties

Use an inline attribute list to set width, alignment, and a caption:

```markdown
![Alt](assets/figure1.png){width=50% align=center caption="Figure 1: Decay curve"}
```

## Audio and video

```markdown
![Audio recording](assets/interview.m4a)
![Demo video](assets/demo.mp4)
```

Open the workspace that contains the document and its assets. The preview
accepts relative paths, absolute paths and local file URLs inside
that workspace. A link through a symlink to an outside file stays blocked.
For an absolute path outside this folder, choose **Insert → Allow External Files**
and select the referenced files. MarkAll refreshes the preview and leaves
the originals in place. Opening a different workspace or quitting the app
clears these permissions. Select the files again when you return.

Use relative paths when moving a project between Mac and iPad.

## Captions and figure numbering

A `caption` attribute adds a numbered caption. Cross-reference with
`\ref{fig:figure1}` after adding a label:

```markdown
![Decay curve](assets/figure1.png){#fig:figure1 caption="Figure 1: Decay curve"}

As shown in Figure \ref{fig:figure1}, ...
```

## Missing assets

A missing local asset shows a clear placeholder with the path that was
expected. MarkAll never fetches a remote image to fill in.
