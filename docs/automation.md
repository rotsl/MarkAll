<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Workspace index and Apple Shortcuts

Open **18 Workspace index and shortcuts** in the example folder to practise on a short paragraph. You can try either exercise on its own.

## Give an assistant a starting point

The Mac app and the full Rust editor can create a local file list for Codex or Claude. The index starts off. You can use the editor and knowledge graph without it.

1. Open the folder you want to work in. Check that it contains only files you are comfortable making available to the assistant.
2. Choose **Appearance → Workspace index**. Turn on **Create a local index for Codex or Claude**.
3. Select **Copy index path**. Open the same folder in your assistant and paste the path with a specific request.

For example, replace the placeholder with the copied path.

> Read the index at PATH. Open only 18 Workspace index and shortcuts.ma. Show me a diff that changes the temperatures to °C. Wait for my approval before editing.

The assistant needs permission to read that folder and to write any file you want it to change. A list of paths cannot grant or limit those permissions. Review the assistant's own privacy settings before sharing a workspace.

### What the file contains

`.markall/assistant-index.json` contains relative paths, an encoding label and instructions for resolving the paths. `workspaceRoot` points one directory up from the index. Document text stays in the original files. The list includes `.ma`, `.mw`, Markdown, plain text, bibliography, CSL, CSV and TeX files. It skips hidden documents, symbolic links and common build directories.

Choose **Refresh** after adding, moving or deleting files. Changes to the text inside an existing file need no refresh. Save your work before asking another editor to change the same file.

### Add a skill

Choose **Open skills folder**. Create `units.md` there, or create a subfolder such as `units` containing `SKILL.md`. Write the instructions in Markdown. The following skill checks temperature units.

```text
Check temperatures in the requested paragraph. Write degrees Celsius as °C.
Keep a space between the number and its unit. Leave all other text alone.
```

Choose **Refresh** and name the skill in your request. MarkAll lists the paths under `skills`. It does not install skills into the assistant or run them.

Turn the index off to remove the generated JSON. Your files in `.markall/skills/` stay in place. If you sync the workspace or put it under version control, review what you share from `.markall/`.

## Run an Apple shortcut

The **⌘** menu is available in the Mac app from the DMG and in MarkAll on iPhone and iPad. In the Rust editor, **⌘** opens the command palette instead.

| Device | Open the Shortcuts menu | Share a saved file |
| --- | --- | --- |
| Mac (DMG) | Click or right-click **⌘** in the document toolbar. | Right-click the file in the workspace sidebar. |
| iPhone or iPad (installed IPA) | Tap or touch and hold **⌘**. Swipe the toolbar sideways if the button is out of view. | Touch and hold the file in the workspace. |

The menu includes **Run Shortcut**, **Share current text**, **Share saved file** and **Open Shortcuts**. Save a new document first to see **Share saved file**.

### Count words with a shortcut

1. In Apple Shortcuts, create a shortcut that accepts text. For a first test, count the words and show the result.
2. In MarkAll, open **⌘ → Run Shortcut**. Enter the shortcut's exact name.
3. Choose **Send text**. The shortcut receives the current source, including front matter and unsaved edits. Use a shortcut you trust.

For a long document, save it and choose **Share saved file**. You can also right-click a file in the sidebar on Mac or touch and hold it on iPhone or iPad to open its share menu.

To create a document in Shortcuts, connect a Text action to **Make MarkAll Document**, then add **Save File**. The output is a UTF-8 file named `Document.ma`. **Open MarkAll** launches the app.

## Add the quick reference widget

On Mac, right-click the desktop and choose **Edit Widgets**. On iPhone or iPad, touch and hold an empty part of the Home Screen, then choose **Edit → Add Widget**.

Search for **MarkAll quick reference** and choose the small or medium size. The widget rotates through syntax tips. Choose **Open** to launch MarkAll. The widget never reads your workspace.

If the widget is missing, launch the installed app once. Check that the build includes the signed widget extension. See the [iOS signing guide](installation/ios-signing.md) or [macOS signing guide](installation/macos-signing.md).
