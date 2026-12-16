<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Portable document packages

Choose Export → MAPACK to save a ZIP archive with the document, local
media and bibliography files. If a referenced file is missing, restore it
or correct its path before you export.

To open an archive, choose Export → Import Portable Package and select a
destination folder. MarkAll checks each file against the SHA-256 digest
in the manifest before extracting it into a new subfolder. On an iPhone
or iPad, open the extracted document from the folder shown after import.

From the command line, choose a new directory for the extracted files.

    markall export paper.ma --format mapack --out paper.mapack
    markall unpack paper.mapack --out paper-copy
