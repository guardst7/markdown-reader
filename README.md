# Markdown Reader

A lightweight, good-looking desktop app for **reading** Markdown (`.md`)
files on Windows 11 — no editing, no clutter, just a clean, book-like
reading view with a table of contents, dark mode, and syntax-highlighted
code blocks.

![status](https://img.shields.io/badge/platform-Windows%2011-2F5233)

## In this folder

| File / folder      | What it is                                              |
|---------------------|----------------------------------------------------------|
| `app.py`             | The application (Python + pywebview)                     |
| `assets/`            | UI: `index.html`, `style.css`, `app.js`                  |
| `sample/welcome.md`  | A sample file to try the app with                        |
| `requirements.txt`   | Python packages the app needs                            |
| `run.bat`            | Double-click to run the app from source (auto-installs)  |
| `build.bat`          | Double-click to build a standalone `MarkdownReader.exe`   |
| `DESIGN.md`          | How the app is designed and why                          |
| `INSTALL.md`         | Full, step-by-step install/setup guide for Windows 11     |

## Fastest way to try it

1. Unzip this folder anywhere (e.g. `C:\Apps\MarkdownReader`).
2. Double-click **`run.bat`**.
3. The app opens with a welcome screen — click **Open File** and pick
   `sample\welcome.md` to see it in action.

That's it — `run.bat` installs everything it needs automatically the
first time. See **INSTALL.md** for prerequisites, the standalone-`.exe`
build option, and troubleshooting.

## Features

- Renders `.md` files as clean, formatted pages (headings, tables, lists,
  task lists, block quotes, images, fenced code with syntax highlighting)
- Auto-generated, clickable table of contents with scroll-position
  highlighting
- Light and dark reading themes
- Adjustable text size
- Recent-files list
- "Open with Markdown Reader" support from File Explorer (after building
  the `.exe`)
- 100% local — no internet connection, accounts, or telemetry

## Licensing

Markdown Reader is free to download, install and use for noncommercial purposes. The source code is publicly available, but modification, redistribution and commercial exploitation are not authorized under the [PolyForm Strict License 1.0.0](LICENSE).

Third-party components remain governed by their respective licenses.
