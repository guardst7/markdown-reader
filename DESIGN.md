# Markdown Reader — Design Document

## 1. Purpose and goals

Build a desktop application for Windows 11 that:

1. Opens and displays Markdown (`.md`) files in a **visual, easy-to-read**
   format (not raw text with `#` and `**` symbols).
2. Is **simple to build and deploy** — few dependencies, a short build
   step, and a single-folder result that runs on a normal Windows 11
   laptop without extra installs.
3. Feels native and fast, not like a heavyweight web app.

Non-goals: this is a **reader**, not an editor. It does not save changes,
sync files, or connect to the internet.

## 2. Technology choices, and why

| Layer            | Choice                          | Why |
|-------------------|----------------------------------|-----|
| Language          | Python 3.10+                     | Ships with a simple installer, huge library ecosystem, easy for anyone to read/modify later. |
| Desktop shell     | **pywebview**                    | A thin Python library that opens a native OS window and renders HTML/CSS/JS inside it. On Windows 11 it uses **Microsoft Edge WebView2**, which is already built into Windows 11 — so there is nothing extra to install for rendering. |
| Markdown engine   | **python-markdown**              | Mature, extensible, supports GitHub-style tables, fenced code blocks, task lists, and auto-generated tables of contents out of the box. |
| Code highlighting | **Pygments**                     | Pairs natively with python-markdown's `codehilite` extension; wide language support. |
| UI                | Plain HTML/CSS/JS                | No framework build step (no Node.js, npm, Webpack, etc.), which keeps the "build and deploy" story to a single Python packaging step. |
| Packaging         | **PyInstaller**                  | Bundles Python + all dependencies into one `.exe` folder that runs on a machine without Python installed. |

### Why not Electron?

Electron would give a similar result but ships its own copy of Chromium
inside every build (100+ MB) and requires Node.js/npm as a build-time
dependency. Since Windows 11 already includes the Edge WebView2 runtime,
pywebview reuses it instead of bundling a second browser — this makes the
built app dramatically smaller and the build step dramatically simpler
(no Node.js required at all).

### Why not a pure-Tkinter UI?

Tkinter (Python's built-in GUI toolkit) cannot render HTML/CSS, so
Markdown output would look plain and would require reinventing table,
code-block, and typography rendering by hand. Using a web view gives
professional-quality typography and layout for free via ordinary CSS.

## 3. Architecture

```
 ┌─────────────────────────────────────────────────────────┐
 │  app.py  (Python, runs as a normal desktop process)       │
 │                                                             │
 │   ┌───────────────┐   read file    ┌────────────────────┐ │
 │   │ Api class      │───────────────▶│ markdown + Pygments│ │
 │   │ (file dialog,  │◀───────────────│ (text → HTML)       │ │
 │   │  recent files) │   HTML + TOC   └────────────────────┘ │
 │   └───────┬───────┘                                        │
 │           │ exposed as window.pywebview.api                │
 │           ▼                                                │
 │   ┌─────────────────────────────────────────────────────┐ │
 │   │   pywebview window  (Edge WebView2 on Windows 11)     │ │
 │   │   loads assets/index.html + style.css + app.js        │ │
 │   └─────────────────────────────────────────────────────┘ │
 └─────────────────────────────────────────────────────────┘
```

**Flow when a user opens a file:**

1. User clicks *Open File* (or presses `Ctrl+O`) in the web UI.
2. `app.js` calls `window.pywebview.api.open_file_dialog()`.
3. Python (`app.py`) shows a native Windows file picker, reads the chosen
   `.md` file from disk, converts it to HTML with `python-markdown`
   (with the `extra`, `codehilite`, `toc`, `sane_lists`, `admonition`,
   and `nl2br` extensions enabled), and returns `{ html, toc, title,
   path, recent }` as JSON to the front end.
4. `app.js` injects the HTML into the page, builds the sidebar outline
   from the returned TOC, and updates the window title and recent-files
   list.

All rendering logic lives in Python; all presentation and interactivity
(theme, zoom, scroll-spy, ribbon, recent-files menu) lives in the
front end. This keeps each side simple and testable independently.

> **Implementation note:** the pywebview `Window` object is deliberately
> *not* stored as an attribute on the `Api` class. pywebview automatically
> scans every attribute of a `js_api` object to build the JS-side bridge,
> and recursing into a live `Window` instance during that scan can crash
> startup (it happened once during development — see the module-level
> `_WINDOW` variable and the comment on the `Api` class in `app.py`).

### File layout

```
markdown-reader/
├── app.py                 # Application entry point + Api (Python ↔ JS bridge)
├── requirements.txt        # pywebview, markdown, Pygments, pyinstaller
├── run.bat                 # Run from source (auto-creates venv, installs deps)
├── build.bat                # Build a standalone MarkdownReader.exe
├── assets/
│   ├── index.html           # App shell (toolbar, sidebar, content pane)
│   ├── style.css             # Visual design system (see §4)
│   └── app.js                # Front-end controller / API bridge
└── sample/
    └── welcome.md             # Sample document for first-run testing
```

## 4. Visual design

The app is styled as a **reading room**: a calm, paper-like page with
book-ish typography, rather than a code-editor look. This matches the
purpose (reading, not editing) and sets it apart from generic developer
tools.

- **Palette** — warm paper background (`#F6F4EF`) and ink text
  (`#211E1A`) in light mode; a near-black background (`#15181A`) with
  warm off-white text in dark mode. A book-cloth green (`#2F5233`) is
  the primary accent, and a muted gold (`#B08D57`) is used sparingly as
  a "foil" accent for links, blockquote rules, and the ribbon.
- **Typography** — headings and body copy use a serif stack (`Georgia`,
  `Iowan Old Style`, `Palatino Linotype`), which ships with Windows and
  reads comfortably for long-form text. UI chrome (toolbar, sidebar,
  buttons) uses `Segoe UI`, Windows 11's native system font, so controls
  feel native while the reading pane feels like a page.
- **Layout** — a fixed left sidebar shows an auto-generated table of
  contents; the content pane is a single centered column capped at
  ~760px, mirroring a printed page's line length for easier reading.
- **Signature element** — a slim **reading-progress ribbon** on the far
  left edge of the window, styled like a bookmark ribbon in gold, fills
  downward as the user scrolls through the document.
- **Motion** — kept minimal and functional: smooth scrolling to headings,
  a short toast notification on file open, and a subtle transition when
  toggling themes. No decorative animation.

All fonts used are ones that already ship with Windows 11, so the app
never needs to download or bundle web fonts — it works fully offline.

## 5. Key features

- **Rendering**: headings, paragraphs, bold/italic, links, ordered and
  unordered lists, task list checkboxes, block quotes, horizontal rules,
  images, tables, fenced and indented code blocks with syntax
  highlighting, and admonition blocks (`!!! note` style).
- **Table of contents**: generated from document headings; clicking a
  heading smooth-scrolls to it, and the currently visible section is
  highlighted automatically as the user scrolls (scroll-spy).
- **Themes**: light and dark, toggled instantly, persisted between runs.
- **Zoom**: `A+` / `A-` buttons and `Ctrl +` / `Ctrl -` adjust reading
  font size, persisted between runs.
- **Recent files**: the last 10 opened files are remembered (stored in
  a small JSON file in the user's home folder) and reachable from the
  *Recent* menu.
- **Command-line / "Open with" support**: `app.py` accepts a file path
  as its first argument, which is how Windows' "Open with" integration
  and double-clicking a `.md` file will work once the app is installed.
- **Reload**: re-reads the current file from disk (`F5` or the Reload
  button) — useful if the file changed since it was opened.

## 6. Data & privacy

The app reads only the files the user explicitly opens. The only
persisted state is a small recent-files list stored locally at
`%USERPROFILE%\.markdown_reader_recent.json`. There is no network
activity, no analytics, and no external services.

## 7. Build & deployment strategy

Two supported paths, both documented in `INSTALL.md`:

1. **Run from source** (`run.bat`) — best while trying the app out or
   making changes; needs Python installed.
2. **Standalone `.exe`** (`build.bat`, using PyInstaller) — best for
   everyday use; produces a `dist\MarkdownReader\` folder containing
   `MarkdownReader.exe` and its dependencies. This folder can be copied
   to any Windows 11 machine and run without installing Python.

## 8. Possible future improvements

- File-system watcher to auto-refresh when the open file changes on
  disk (currently manual via Reload/`F5`).
- Export the rendered page to PDF or print directly.
- Full-text search within a document.
- Multi-tab support for several open documents at once.
- An installer (e.g. Inno Setup) that adds Start Menu shortcuts and
  registers Markdown Reader as an "Open with" option automatically.
