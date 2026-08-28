/* Markdown Reader — front-end controller
   Bridges the pywebview Python API to the DOM, and owns all UI behavior:
   opening files, theme, zoom, table of contents, recent files, and the
   reading-progress ribbon. */

(function () {
  "use strict";

  const els = {
    content: document.getElementById("content"),
    contentWrap: document.getElementById("content-wrap"),
    toc: document.getElementById("toc"),
    docTitle: document.getElementById("doc-title"),
    ribbonFill: document.getElementById("ribbon-fill"),
    toast: document.getElementById("toast"),
    recentMenu: document.getElementById("recent-menu"),
    pygmentsStyle: document.getElementById("pygments-style"),
    html: document.documentElement,
  };

  const state = {
    theme: localStorage.getItem("mdreader-theme") || "light",
    fontSize: parseInt(localStorage.getItem("mdreader-fontsize") || "17", 10),
  };

  const MIN_FONT = 13;
  const MAX_FONT = 24;

  // ---------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------
  function init() {
    els.html.setAttribute("data-theme", state.theme);
    applyFontSize();
    wireToolbar();
    wireKeyboardShortcuts();
    wireDragAndDrop();
    loadRecentIntoMenu(); // best-effort until api is ready
    whenApiReady(loadPygmentsCss);
    whenApiReady(() => callApi("get_recent_files").then(renderRecentMenu));
  }

  function whenApiReady(fn) {
    if (window.pywebview && window.pywebview.api) return fn();
    window.addEventListener("pywebviewready", fn, { once: true });
  }

  function callApi(method, ...args) {
    if (!window.pywebview || !window.pywebview.api) {
      return Promise.reject(new Error("API not ready yet"));
    }
    return window.pywebview.api[method](...args);
  }

  // ---------------------------------------------------------------------
  // Toolbar wiring
  // ---------------------------------------------------------------------
  function wireToolbar() {
    document.getElementById("btn-open").addEventListener("click", openFile);
    document.getElementById("btn-open-empty").addEventListener("click", openFile);
    document.getElementById("btn-reload").addEventListener("click", reloadCurrent);
    document.getElementById("btn-theme").addEventListener("click", toggleTheme);
    document.getElementById("btn-zoom-in").addEventListener("click", () => zoom(1));
    document.getElementById("btn-zoom-out").addEventListener("click", () => zoom(-1));

    const recentBtn = document.getElementById("btn-recent");
    recentBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      els.recentMenu.classList.toggle("hidden");
    });
    document.addEventListener("click", () => els.recentMenu.classList.add("hidden"));

    els.contentWrap.addEventListener("scroll", updateRibbon);
  }

  function wireKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "o") { e.preventDefault(); openFile(); }
      if (ctrl && e.key === "=") { e.preventDefault(); zoom(1); }
      if (ctrl && e.key === "-") { e.preventDefault(); zoom(-1); }
      if (e.key === "F5") { e.preventDefault(); reloadCurrent(); }
    });
  }

  function wireDragAndDrop() {
    // pywebview intercepts native OS drag-drop of files onto the window
    // and exposes them here (Chromium/WebView2 backend).
    window.addEventListener("dragover", (e) => e.preventDefault());
    window.addEventListener("drop", (e) => {
      e.preventDefault();
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file && file.path) {
        callApi("load_file", file.path).then(renderResult);
      } else {
        showToast("Drag-and-drop needs a local file path. Use \u201cOpen File\u201d instead.");
      }
    });
  }

  // ---------------------------------------------------------------------
  // File operations
  // ---------------------------------------------------------------------
  function openFile() {
    callApi("open_file_dialog").then((result) => {
      if (result) renderResult(result);
    }).catch((err) => {
      const detail = err && (err.message || err.toString());
      console.error("open_file_dialog failed:", err);
      showToast(detail ? `Could not open file dialog: ${detail}` : "Could not open the file dialog.");
    });
  }

  function reloadCurrent() {
    callApi("reload_current").then(renderResult).catch(() => {
      showToast("Nothing to reload yet.");
    });
  }

  function renderResult(data) {
    if (!data) return;
    if (data.error) { showToast(data.error); return; }

    els.content.innerHTML = data.html;
    els.content.classList.add("markdown-body");
    els.docTitle.textContent = data.title || "Untitled";
    document.title = `${data.title} — Markdown Reader`;

    buildToc(data.toc);
    els.contentWrap.scrollTop = 0;
    updateRibbon();

    if (data.recent) renderRecentMenu(data.recent);
    showToast(`Opened ${data.title}`);
  }

  // Called directly by app.py when a file is passed on the command line
  // (e.g. "Open with Markdown Reader" from Windows Explorer).
  window.__loadFileData = function (data) { renderResult(data); };

  // ---------------------------------------------------------------------
  // Table of contents
  // ---------------------------------------------------------------------
  function buildToc(tocHtml) {
    if (!tocHtml || !tocHtml.trim()) {
      els.toc.innerHTML = '<p class="empty-hint">This document has no headings.</p>';
      return;
    }
    els.toc.innerHTML = tocHtml;
    // Wire smooth-scroll + active-link highlighting
    els.toc.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        const id = decodeURIComponent(a.getAttribute("href").replace("#", ""));
        const target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    setupTocScrollSpy();
  }

  function setupTocScrollSpy() {
    const headings = Array.from(els.content.querySelectorAll("h1, h2, h3, h4, h5, h6"))
      .filter((h) => h.id);
    if (!headings.length) return;

    const links = els.toc.querySelectorAll("a");
    const linkFor = (id) => Array.from(links).find(
      (a) => decodeURIComponent(a.getAttribute("href").replace("#", "")) === id
    );

    els.contentWrap.addEventListener("scroll", () => {
      let current = headings[0];
      const scrollPos = els.contentWrap.scrollTop + 90;
      for (const h of headings) {
        if (h.offsetTop <= scrollPos) current = h; else break;
      }
      links.forEach((a) => a.classList.remove("active"));
      const active = linkFor(current.id);
      if (active) active.classList.add("active");
    });
  }

  // ---------------------------------------------------------------------
  // Reading-progress ribbon
  // ---------------------------------------------------------------------
  function updateRibbon() {
    const el = els.contentWrap;
    const scrollable = el.scrollHeight - el.clientHeight;
    const pct = scrollable > 0 ? Math.min(100, (el.scrollTop / scrollable) * 100) : 0;
    els.ribbonFill.style.height = pct + "%";
  }

  // ---------------------------------------------------------------------
  // Theme + zoom
  // ---------------------------------------------------------------------
  function toggleTheme() {
    state.theme = state.theme === "light" ? "dark" : "light";
    els.html.setAttribute("data-theme", state.theme);
    localStorage.setItem("mdreader-theme", state.theme);
    loadPygmentsCss();
  }

  function zoom(direction) {
    state.fontSize = Math.max(MIN_FONT, Math.min(MAX_FONT, state.fontSize + direction));
    localStorage.setItem("mdreader-fontsize", String(state.fontSize));
    applyFontSize();
  }

  function applyFontSize() {
    document.documentElement.style.setProperty("--reader-font-size", state.fontSize + "px");
  }

  function loadPygmentsCss() {
    const style = state.theme === "dark" ? "monokai" : "default";
    callApi("get_pygments_css", style).then((css) => {
      els.pygmentsStyle.textContent = css;
    }).catch(() => {});
  }

  // ---------------------------------------------------------------------
  // Recent files menu
  // ---------------------------------------------------------------------
  function loadRecentIntoMenu() {
    els.recentMenu.innerHTML = '<div class="menu-empty">Loading…</div>';
  }

  function renderRecentMenu(paths) {
    if (!paths || !paths.length) {
      els.recentMenu.innerHTML = '<div class="menu-empty">No recent files yet.</div>';
      return;
    }
    els.recentMenu.innerHTML = "";
    paths.forEach((p) => {
      const item = document.createElement("div");
      item.className = "menu-item";
      item.textContent = p;
      item.title = p;
      item.addEventListener("click", () => {
        els.recentMenu.classList.add("hidden");
        callApi("load_file", p).then(renderResult);
      });
      els.recentMenu.appendChild(item);
    });
  }

  // ---------------------------------------------------------------------
  // Toast
  // ---------------------------------------------------------------------
  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    const duration = Math.min(9000, Math.max(2600, msg.length * 60));
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), duration);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
