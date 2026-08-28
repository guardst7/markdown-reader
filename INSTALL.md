# Installing Markdown Reader on Windows 11

This guide walks through everything needed to get Markdown Reader running
on a Windows 11 laptop, from prerequisites to daily use. No prior
programming experience is required — just follow the steps in order.

There are two ways to use the app:

- **Option A — Quick run**: double-click a script, the app runs. Best if
  you just want to try it or don't mind Python staying installed.
- **Option B — Standalone app**: build one `.exe` you can pin to your
  Start Menu / Taskbar like any other app. Best for daily use.

Both use the same prerequisites, covered first.

---

## 1. Prerequisites

### 1.1 Windows 11

The app targets Windows 11. It relies on **Microsoft Edge WebView2**,
which Windows 11 includes by default. In the rare case it's missing
(e.g. a stripped-down Windows image), install it here:

- Download: https://developer.microsoft.com/microsoft-edge/webview2/
  → choose **"Evergreen Bootstrapper"** → run the downloaded file →
  click through the installer.

To check whether you already have it: open **Settings → Apps → Installed
apps** and search for "WebView2". If it's listed, you're set.

### 1.2 Python 3.10 or newer

1. Go to https://www.python.org/downloads/ and click **Download Python**
   (it auto-selects the latest version for Windows).
2. Run the downloaded installer.
3. **Important:** on the first install screen, check the box
   **"Add python.exe to PATH"** at the bottom before clicking **Install
   Now**.
4. When it finishes, click **Close**.
5. Verify it worked: press `Win`, type `cmd`, press Enter to open
   Command Prompt, then type:
   ```
   python --version
   ```
   You should see something like `Python 3.12.4`. If instead you see
   `'python' is not recognized...`, restart your computer (PATH changes
   need a restart to apply everywhere) and try again.

That's the only prerequisite — everything else (pywebview, markdown,
Pygments, PyInstaller) is a Python package installed automatically by
the scripts included in this project, into a self-contained virtual
environment so it never affects other Python projects on your machine.

---

## 2. Get the app onto your laptop

1. Download the provided `markdown-reader.zip` file.
2. Right-click the zip file → **Extract All...** → choose a location you
   like (for example `C:\Apps\`) → **Extract**.
3. You should now have a folder such as `C:\Apps\markdown-reader\`
   containing `app.py`, `run.bat`, `build.bat`, and the other project
   files.

---

## 3. Option A — Quick run (uses Python directly)

1. Open the extracted `markdown-reader` folder in File Explorer.
2. Double-click **`run.bat`**.
3. A black command-window will appear and, the first time only, will:
   - create a private virtual environment (`venv` folder),
   - install `pywebview`, `markdown`, and `Pygments` into it.
   This takes 30 seconds to a couple of minutes depending on your
   internet connection.
4. The Markdown Reader window opens automatically once setup finishes.
5. Click **Open File** and choose any `.md` file — or pick
   `sample\welcome.md` from this project to see a demo.

Every time after the first, `run.bat` starts instantly (it only
reinstalls if a dependency is missing). Keep the black command window
open while using the app; closing it also closes the app.

> **Note:** this option requires Python to remain installed on the
> laptop. If you'd rather have a normal double-click app that doesn't
> need Python around, use Option B.

---

## 4. Option B — Build a standalone .exe (recommended for daily use)

1. Open the extracted `markdown-reader` folder.
2. Double-click **`build.bat`**.
3. The first run will (again) set up the virtual environment and install
   dependencies, including **PyInstaller**, then package the app. This
   step takes a few minutes — you'll see PyInstaller's build log scroll
   by. Wait for it to say **"Build complete!"**.
4. Your app is now at:
   ```
   markdown-reader\dist\MarkdownReader\MarkdownReader.exe
   ```
5. **Pin it for easy access:**
   - Right-click `MarkdownReader.exe` → **Show more options** → **Send
     to → Desktop (create shortcut)**, or
   - Right-click it → **Pin to Start** / **Pin to taskbar**.
6. Double-click the `.exe` (or its shortcut) any time to launch the app —
   no command window, no Python required on this or any other machine
   you copy the `dist\MarkdownReader` folder to.

### Moving it to another laptop

The entire `dist\MarkdownReader\` folder is self-contained. Copy that
whole folder (not just the `.exe`) to a USB drive or another Windows 11
machine, and `MarkdownReader.exe` inside it will run without any
installation steps, Python, or internet connection.

### Optional: open `.md` files by double-clicking them in File Explorer

1. Right-click any `.md` file → **Open with → Choose another app**.
2. Scroll down and click **More apps**, then **Look for another app on
   this PC**.
3. Browse to `MarkdownReader.exe` (inside `dist\MarkdownReader\`) and
   select it.
4. Optionally check **"Always use this app to open .md files"**.

From then on, double-clicking any `.md` file opens it directly in
Markdown Reader.

---

## 5. Everyday use

- **Open File** (or `Ctrl+O`): pick a `.md` file to read.
- **Recent ▾**: quickly reopen one of your last 10 files.
- **Reload** (or `F5`): re-reads the current file — handy if you (or
  another program) just edited it.
- **A− / A+**: shrink or grow the reading text size.
- **◐**: toggle light / dark theme.
- Click any heading in the left **Contents** sidebar to jump to it.

---

## 6. Troubleshooting

| Problem | Fix |
|---|---|
| `run.bat` says `python` is not recognized | Python isn't on PATH. Reinstall Python and check "Add python.exe to PATH", then restart your computer. |
| App crashes on launch with `webview.errors.WebViewException: Main window failed to start` | This was a bug in an earlier version of `app.py` (a startup-time crash inside pywebview itself). It's fixed in the current `app.py` in this package — update to it and the crash goes away. |
| `'venv\Scripts\activate.bat' is not recognized`, or pip errors mentioning a path under `AppData\Roaming\Python\...` | The virtual environment wasn't created successfully, so the script fell back to your global Python. Delete the `venv` folder inside `markdown-reader` completely, close any open MarkdownReader/Python windows, and re-run `run.bat` or `build.bat` — the current scripts detect and rebuild a broken `venv` automatically, and always use the venv's own `python.exe` directly instead of relying on `activate.bat`. |
| `Access is denied` while installing a package (e.g. `clr_loader`) | A file was locked by another running process. Close any running `MarkdownReader.exe`, Python windows, or antivirus scan in progress, delete the `venv` folder, and re-run the script. |
| `'pyinstaller' is not recognized` even though the script said "Build complete!" | This was a bug in an earlier version of `build.bat`: it printed success without checking whether PyInstaller actually ran. Use the current `build.bat` from this package — it now checks that `MarkdownReader.exe` genuinely exists before reporting success, and fails loudly with the real error otherwise. |
| Window opens blank / white | Install the WebView2 runtime — see §1.1. |
| App opens fine, but **clicking "Open File" does nothing** | This almost always means the built `.exe` is missing the .NET file-dialog bridge (`pythonnet`) that PyInstaller didn't bundle. Delete the `build` and `dist` folders, make sure you have the latest `build.bat` and `requirements.txt` from this package (they explicitly bundle `pythonnet`/`clr_loader`), then run `build.bat` again. If it still doesn't work, check the log file described below — it will contain the exact error. |
| `build.bat` fails during the PyInstaller step | Make sure no antivirus is blocking script execution, then re-run `build.bat`. Corporate laptops sometimes need an IT-approved exception for building `.exe` files. |
| "Windows protected your PC" warning when launching the built `.exe` | This is normal for apps that aren't digitally signed. Click **More info → Run anyway**. (You built this yourself from the included source, so this is expected and safe.) |
| Want to start completely fresh | Delete the `venv`, `build`, and `dist` folders inside `markdown-reader`, then re-run `run.bat` or `build.bat`. |
| Need to update dependencies later | Delete the `venv` folder and re-run `run.bat` or `build.bat` — it will recreate it with the versions listed in `requirements.txt`. |

### Reading the log file

The built `.exe` runs without a console window, so if something goes
wrong silently (like the file dialog not responding), the details are
written to a log file instead of being visible on screen. Open it with
Notepad at:

```
%USERPROFILE%\.markdown_reader.log
```

It records app startup, every file opened, and the full error and
traceback for anything that fails — that's the fastest way to tell what
actually went wrong. As of this version, the app also shows a short
version of any error directly in the app as a message at the bottom of
the window, so you shouldn't need to dig into the log for most problems.

---

## 7. Uninstalling

Since nothing is installed system-wide, simply delete the
`markdown-reader` folder (and any desktop/taskbar shortcuts you created
to the `.exe`). If you registered it as the default app for `.md` files
in §4, Windows will just ask you to pick another app the next time you
open one.
