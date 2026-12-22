#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::{Path, PathBuf};

use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use serde::Serialize;
use tauri::WebviewWindow;

const SPRINGDRAW_EXTENSION: &str = "springdraw";
const LEGACY_EXCALIDRAW_EXTENSION: &str = "excalidraw";
const LEGACY_IDENTIFIER: &str = "app.spirngdraw.desktop";
const IDENTIFIER: &str = "app.springdraw.desktop";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct OpenedDocument {
    path: String,
    name: String,
    content: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SavedDocument {
    path: String,
    name: String,
}

fn file_name_of(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| format!("未命名白板.{SPRINGDRAW_EXTENSION}"))
}

fn ensure_extension(path: PathBuf, extension: &str) -> PathBuf {
    let already_has_extension = path
        .extension()
        .map(|ext| ext.to_string_lossy().eq_ignore_ascii_case(extension))
        .unwrap_or(false);
    if already_has_extension {
        return path;
    }
    let mut result = path.clone();
    let file_name = path
        .file_name()
        .map(|name| format!("{}.{}", name.to_string_lossy(), extension))
        .unwrap_or_else(|| format!("未命名白板.{extension}"));
    result.set_file_name(file_name);
    result
}

fn write_file(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(|error| format!("创建目录失败：{error}"))?;
        }
    }
    fs::write(path, bytes).map_err(|error| format!("写入文件失败：{error}"))
}

#[tauri::command]
fn open_document() -> Result<Option<OpenedDocument>, String> {
    let picked = rfd::FileDialog::new()
        .set_title("打开白板")
        .add_filter("SpringDraw 白板", &[SPRINGDRAW_EXTENSION])
        .add_filter("Excalidraw 白板（旧格式）", &[LEGACY_EXCALIDRAW_EXTENSION])
        .add_filter("JSON 文件", &["json"])
        .pick_file();
    let Some(path) = picked else {
        return Ok(None);
    };
    let content = fs::read_to_string(&path).map_err(|error| format!("读取文件失败：{error}"))?;
    Ok(Some(OpenedDocument {
        path: path.to_string_lossy().into_owned(),
        name: file_name_of(&path),
        content,
    }))
}

#[tauri::command]
fn save_document(
    path: Option<String>,
    content: String,
    suggested_name: String,
) -> Result<Option<SavedDocument>, String> {
    let target = match path {
        Some(existing) if !existing.is_empty() => PathBuf::from(existing),
        _ => {
            let picked = rfd::FileDialog::new()
                .set_title("保存白板")
                .set_file_name(&suggested_name)
                .add_filter("SpringDraw 白板", &[SPRINGDRAW_EXTENSION])
                .save_file();
            match picked {
                Some(path) => ensure_extension(path, SPRINGDRAW_EXTENSION),
                None => return Ok(None),
            }
        }
    };
    write_file(&target, content.as_bytes())?;
    Ok(Some(SavedDocument {
        name: file_name_of(&target),
        path: target.to_string_lossy().into_owned(),
    }))
}

#[tauri::command]
fn export_binary_file(
    data_base64: String,
    suggested_name: String,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<Option<String>, String> {
    let primary_extension = extensions
        .first()
        .cloned()
        .unwrap_or_else(|| "bin".to_string());
    let extension_refs: Vec<&str> = extensions.iter().map(String::as_str).collect();
    let mut dialog = rfd::FileDialog::new()
        .set_title("导出文件")
        .set_file_name(&suggested_name);
    if !extension_refs.is_empty() {
        dialog = dialog.add_filter(&filter_name, &extension_refs);
    }
    let Some(path) = dialog.save_file() else {
        return Ok(None);
    };
    let target = ensure_extension(path, &primary_extension);
    let bytes = STANDARD
        .decode(data_base64.as_bytes())
        .map_err(|error| format!("解码导出数据失败：{error}"))?;
    write_file(&target, &bytes)?;
    Ok(Some(target.to_string_lossy().into_owned()))
}

#[tauri::command]
fn set_window_title(window: WebviewWindow, title: String) -> Result<(), String> {
    window.set_title(&title).map_err(|error| error.to_string())
}

/// Move the WebView2 / WebKit data directory created under the old identifier
/// so existing autosaves and theme settings survive the rename to SpringDraw.
fn migrate_legacy_data_dir() {
    let base = if cfg!(target_os = "windows") {
        std::env::var_os("LOCALAPPDATA").map(PathBuf::from)
    } else {
        std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .or_else(|| {
                std::env::var_os("HOME")
                    .map(|home| PathBuf::from(home).join(".local").join("share"))
            })
    };
    let Some(base) = base else {
        return;
    };
    let old_dir = base.join(LEGACY_IDENTIFIER);
    let new_dir = base.join(IDENTIFIER);
    if old_dir.is_dir() && !new_dir.exists() {
        let _ = fs::rename(&old_dir, &new_dir);
    }
}

fn main() {
    migrate_legacy_data_dir();
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            open_document,
            save_document,
            export_binary_file,
            set_window_title
        ])
        .run(tauri::generate_context!())
        .expect("启动 SpringDraw 失败");
}
