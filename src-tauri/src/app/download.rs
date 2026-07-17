use crate::util::{
    check_file_or_append, get_download_message_with_lang, sanitize_download_filename,
    MessageType,
};
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager, Webview, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

fn eval_js(window: &WebviewWindow, script: &str) {
    if let Err(error) = window.eval(script) {
        eprintln!("[Pake] Failed to run download UI script: {error}");
    }
}

fn eval_js_webview(webview: &Webview<tauri::Wry>, script: &str) {
    if let Err(error) = webview.eval(script) {
        eprintln!("[Pake] Failed to run download UI script: {error}");
    }
}

fn json_string(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
}

pub fn show_download_started(window: &WebviewWindow, filename: &str) {
    let script = format!(
        "pakeDownloadProgress({}, null);",
        json_string(filename)
    );
    eval_js(window, &script);
}

pub fn show_download_started_webview(webview: &Webview<tauri::Wry>, filename: &str) {
    let script = format!(
        "pakeDownloadProgress({}, null);",
        json_string(filename)
    );
    eval_js_webview(webview, &script);
}

pub fn show_download_percent(window: &WebviewWindow, filename: &str, percent: u8) {
    let script = format!(
        "pakeDownloadProgress({}, {});",
        json_string(filename),
        percent.min(100)
    );
    eval_js(window, &script);
}

pub fn finish_download_ui(window: &WebviewWindow, success: bool) {
    eval_js(window, &format!("pakeDownloadHide({success});"));
}

pub fn finish_download_ui_webview(webview: &Webview<tauri::Wry>, success: bool) {
    eval_js_webview(webview, &format!("pakeDownloadHide({success});"));
}

pub fn show_download_result(window: &WebviewWindow, message_type: MessageType, detail: &str) {
    let base = get_download_message_with_lang(message_type, None);
    let message = if detail.is_empty() {
        base
    } else {
        format!("{base}\n{detail}")
    };
    let script = format!("pakeToast({});", json_string(&message));
    eval_js(window, &script);
}

pub fn show_download_result_webview(
    webview: &Webview<tauri::Wry>,
    message_type: MessageType,
    detail: &str,
) {
    let base = get_download_message_with_lang(message_type, None);
    let message = if detail.is_empty() {
        base
    } else {
        format!("{base}\n{detail}")
    };
    let script = format!("pakeToast({});", json_string(&message));
    eval_js_webview(webview, &script);
}

fn resolve_picked_save_path(filename: &str, picked_path: PathBuf) -> Option<PathBuf> {
    let resolved = if picked_path.extension().is_none()
        && Path::new(filename).extension().is_some()
    {
        picked_path.with_extension(
            Path::new(filename)
                .extension()
                .unwrap_or_default(),
        )
    } else {
        picked_path
    };

    let path_str = resolved.to_str()?;
    Some(PathBuf::from(check_file_or_append(path_str)))
}

/// Default save location for webview-initiated downloads (Downloads folder).
///
/// Must not block the UI thread. The `on_download` callback runs while WebKit is
/// starting a transfer; showing a modal save dialog there freezes macOS apps.
pub fn default_download_path(app: &AppHandle, default_filename: &str) -> Option<PathBuf> {
    let filename = sanitize_download_filename(default_filename);
    let download_dir = app.path().download_dir().ok()?;
    let candidate = download_dir.join(&filename);
    let path_str = candidate.to_str()?;
    Some(PathBuf::from(check_file_or_append(path_str)))
}

/// Blocking save dialog. Prefer [`prompt_save_path_async`] from async handlers.
#[allow(dead_code)]
pub fn prompt_save_path(app: &AppHandle, default_filename: &str) -> Option<PathBuf> {
    let filename = sanitize_download_filename(default_filename);
    let download_dir = app.path().download_dir().ok()?;

    let picked = app
        .dialog()
        .file()
        .set_title("Save Download")
        .set_file_name(&filename)
        .set_directory(download_dir)
        .blocking_save_file()?;

    let picked_path: PathBuf = picked.into_path().ok()?;
    resolve_picked_save_path(&filename, picked_path)
}

/// Non-blocking save dialog for invoke-driven downloads (context menu, etc.).
pub async fn prompt_save_path_async(
    app: &AppHandle,
    default_filename: &str,
) -> Option<PathBuf> {
    let filename = sanitize_download_filename(default_filename);
    let download_dir = app.path().download_dir().ok()?;
    let (tx, rx) = tokio::sync::oneshot::channel();

    app.dialog()
        .file()
        .set_title("Save Download")
        .set_file_name(&filename)
        .set_directory(download_dir)
        .save_file(move |picked| {
            let path = picked
                .and_then(|file| file.into_path().ok())
                .and_then(|picked_path| resolve_picked_save_path(&filename, picked_path));
            let _ = tx.send(path);
        });

    rx.await.ok().flatten()
}

pub fn format_saved_path(path: &Path) -> String {
    path.display().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_picked_save_path_appends_extension() {
        let picked = PathBuf::from("/tmp/report");
        let resolved = resolve_picked_save_path("report.pdf", picked).unwrap();
        assert_eq!(resolved, PathBuf::from("/tmp/report.pdf"));
    }
}
