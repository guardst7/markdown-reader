"""
Markdown Reader
A lightweight, native-feeling desktop app for reading Markdown files.

Runs a local window (via pywebview / Windows 11's built-in Edge WebView2
runtime) and renders Markdown files as clean, book-like formatted pages.

Author: Generated for local use.
"""

import json
import logging
import os
import sys
import traceback

import markdown
import webview
from pygments.formatters import HtmlFormatter

APP_TITLE = "Markdown Reader"
APP_VERSION = "1.0.0"

# The built .exe runs with --windowed (no console window), so print()/
# stderr output is invisible. Log to a file instead so problems (like a
# missing native file-dialog dependency) can actually be diagnosed.
LOG_PATH = os.path.join(os.path.expanduser("~"), ".markdown_reader.log")
logging.basicConfig(
    filename=LOG_PATH,
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)


def _log_exception(context: str, exc: Exception) -> str:
    """Log full traceback to the log file; return a short user-facing message."""
    logging.error("%s: %s\n%s", context, exc, traceback.format_exc())
    return f"{context}: {exc}"

MD_EXTENSIONS = [
    "extra",          # tables, fenced code, footnotes, etc.
    "codehilite",      # syntax highlighting
    "toc",              # table of contents + heading anchors
    "sane_lists",
    "admonition",
    "nl2br",
]

MD_EXTENSION_CONFIGS = {
    "codehilite": {"guess_lang": False, "css_class": "highlight"},
    "toc": {"permalink": False},
}


def resource_path(relative_path: str) -> str:
    """Resolve a path that works both in dev and inside a PyInstaller .exe."""
    try:
        base_path = sys._MEIPASS  # type: ignore[attr-defined]
    except AttributeError:
        base_path = os.path.dirname(os.path.abspath(__file__))
    return os.path.join(base_path, relative_path)


def render_markdown(md_text: str):
    md = markdown.Markdown(
        extensions=MD_EXTENSIONS,
        extension_configs=MD_EXTENSION_CONFIGS,
        output_format="html5",
    )
    html = md.convert(md_text)
    return html, md.toc


# The live pywebview Window instance, set once in main(). Kept as a plain
# module global -- NOT an attribute of Api -- so pywebview's js_api
# auto-introspection (see Api's docstring) never touches it.
_WINDOW = None


class Api:
    """Exposed to the JS front-end as `window.pywebview.api`.

    IMPORTANT: pywebview auto-scans every attribute of this object (even
    private-looking ones) to build the JS-side bridge. It must never hold
    a direct reference to the pywebview Window object as an attribute --
    recursing into Window internals (e.g. window.dom.body) during that
    scan crashes startup with "Main window failed to start". The window
    reference is therefore kept in a module-level variable instead.
    """

    def __init__(self):
        self.current_path = None
        self.recent_files = []
        self.recent_store = os.path.join(
            os.path.expanduser("~"), ".markdown_reader_recent.json"
        )
        self._load_recent()

    # -- recent files --------------------------------------------------
    def _load_recent(self):
        try:
            if os.path.exists(self.recent_store):
                with open(self.recent_store, "r", encoding="utf-8") as f:
                    self.recent_files = json.load(f)
        except Exception:
            self.recent_files = []

    def _save_recent(self):
        try:
            with open(self.recent_store, "w", encoding="utf-8") as f:
                json.dump(self.recent_files[:10], f)
        except Exception:
            pass

    def _remember(self, path):
        path = str(path)
        if path in self.recent_files:
            self.recent_files.remove(path)
        self.recent_files.insert(0, path)
        self.recent_files = self.recent_files[:10]
        self._save_recent()

    def get_recent_files(self):
        return [p for p in self.recent_files if os.path.exists(p)]

    # -- file operations -------------------------------------------------
    def open_file_dialog(self):
        logging.info("open_file_dialog called")
        try:
            file_types = (
                "Markdown Files (*.md;*.markdown;*.mdown;*.mkd)",
                "All files (*.*)",
            )
            result = _WINDOW.create_file_dialog(
                webview.OPEN_DIALOG, allow_multiple=False, file_types=file_types
            )
        except Exception as e:  # noqa: BLE001 - want to surface *any* failure
            msg = _log_exception("Could not open the file picker", e)
            return {
                "error": (
                    f"{msg}\n\nThis usually means a required Windows "
                    "component (the .NET/WebView2 file-dialog bridge) is "
                    "missing. See INSTALL.md, section 6 (Troubleshooting), "
                    f"and check the log file at:\n{LOG_PATH}"
                )
            }
        if not result:
            logging.info("File dialog was cancelled by the user")
            return None
        logging.info("File selected: %s", result[0])
        return self.load_file(result[0])

    def load_file(self, path):
        try:
            with open(path, "r", encoding="utf-8", errors="replace") as f:
                text = f.read()
        except Exception as e:
            return {"error": _log_exception("Could not read file", e)}

        html, toc = render_markdown(text)
        self.current_path = path
        self._remember(path)
        return {
            "html": html,
            "toc": toc,
            "title": os.path.basename(path),
            "path": path,
            "recent": self.get_recent_files(),
        }

    def reload_current(self):
        if self.current_path and os.path.exists(self.current_path):
            return self.load_file(self.current_path)
        return {"error": "No file is currently open."}

    def get_pygments_css(self, style_name="default"):
        return HtmlFormatter(style=style_name).get_style_defs(".highlight")


def main():
    global _WINDOW
    logging.info("=== Markdown Reader %s starting (platform=%s, frozen=%s) ===",
                 APP_VERSION, sys.platform, getattr(sys, "frozen", False))
    api = Api()
    index_path = resource_path(os.path.join("assets", "index.html"))

    window = webview.create_window(
        f"{APP_TITLE}",
        url=index_path,
        js_api=api,
        width=1280,
        height=840,
        min_size=(860, 560),
        text_select=True,
        background_color="#F6F4EF",
    )
    _WINDOW = window

    def on_loaded():
        # Support "Open with..." / double-click a .md file, or a CLI arg.
        if len(sys.argv) > 1 and os.path.exists(sys.argv[1]):
            data = api.load_file(sys.argv[1])
            window.evaluate_js(f"window.__loadFileData({json.dumps(data)})")

    # gui="edgechromium" pins Windows to the built-in WebView2 runtime.
    gui = "edgechromium" if sys.platform == "win32" else None
    webview.start(on_loaded, gui=gui, debug=False)


if __name__ == "__main__":
    main()
