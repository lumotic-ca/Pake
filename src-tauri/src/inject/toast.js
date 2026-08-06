// Lightweight in-page download UI used by Rust (toasts + progress panel).
document.addEventListener("DOMContentLoaded", () => {
  const PANEL_ID = "bake-download-panel";

  function bakeToast(msg) {
    const m = document.createElement("div");
    m.textContent = msg;
    m.style.cssText =
      "max-width:min(420px, 70vw);min-width:120px;padding:8px 14px;color:#fff;line-height:1.4;text-align:left;border-radius:8px;position:fixed;bottom:24px;right:28px;z-index:999999;background:rgba(0,0,0,.85);font-size:13px;white-space:pre-wrap;word-break:break-word;";
    document.body.appendChild(m);
    setTimeout(function () {
      const d = 0.5;
      m.style.transition =
        "transform " + d + "s ease-in, opacity " + d + "s ease-in";
      m.style.opacity = "0";
      setTimeout(function () {
        if (m.parentNode) {
          document.body.removeChild(m);
        }
      }, d * 1000);
    }, 4500);
  }

  function ensureDownloadPanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) {
      return panel;
    }

    panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.style.cssText =
      "position:fixed;bottom:24px;right:28px;z-index:999998;width:min(360px, 80vw);padding:12px 14px;border-radius:10px;background:rgba(20,20,20,.92);color:#fff;font-size:13px;box-shadow:0 8px 24px rgba(0,0,0,.35);";

    const title = document.createElement("div");
    title.id = "bake-download-title";
    title.style.cssText =
      "font-weight:600;margin-bottom:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";

    const barOuter = document.createElement("div");
    barOuter.style.cssText =
      "height:6px;border-radius:999px;background:rgba(255,255,255,.18);overflow:hidden;";

    const barInner = document.createElement("div");
    barInner.id = "bake-download-bar";
    barInner.style.cssText =
      "height:100%;width:0%;background:#4ade80;transition:width .2s ease;";

    const status = document.createElement("div");
    status.id = "bake-download-status";
    status.style.cssText = "margin-top:8px;opacity:.85;font-size:12px;";

    barOuter.appendChild(barInner);
    panel.appendChild(title);
    panel.appendChild(barOuter);
    panel.appendChild(status);
    document.body.appendChild(panel);
    return panel;
  }

  function bakeDownloadProgress(filename, percent) {
    const panel = ensureDownloadPanel();
    const title = document.getElementById("bake-download-title");
    const bar = document.getElementById("bake-download-bar");
    const status = document.getElementById("bake-download-status");

    if (title) {
      title.textContent = "Downloading: " + (filename || "file");
    }

    if (bar) {
      if (percent === null || percent === undefined) {
        bar.style.width = "35%";
        bar.style.background =
          "linear-gradient(90deg, #4ade80 0%, #22c55e 50%, #4ade80 100%)";
        bar.style.backgroundSize = "200% 100%";
        bar.style.animation = "bake-download-pulse 1.2s ease-in-out infinite";
      } else {
        bar.style.animation = "none";
        bar.style.background = "#4ade80";
        bar.style.width = Math.max(0, Math.min(100, percent)) + "%";
      }
    }

    if (status) {
      if (percent === null || percent === undefined) {
        status.textContent = "Preparing download…";
      } else {
        status.textContent = percent + "% complete";
      }
    }

    panel.style.display = "block";
  }

  function bakeDownloadHide() {
    const panel = document.getElementById(PANEL_ID);
    if (panel) {
      panel.style.display = "none";
    }
  }

  if (!document.getElementById("bake-download-style")) {
    const style = document.createElement("style");
    style.id = "bake-download-style";
    style.textContent =
      "@keyframes bake-download-pulse { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }";
    document.head.appendChild(style);
  }

  window.bakeToast = bakeToast;
  window.bakeDownloadProgress = bakeDownloadProgress;
  window.bakeDownloadHide = bakeDownloadHide;
});
