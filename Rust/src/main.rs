// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

mod engine;

use serde_json::{Value, json};
use std::{
    ffi::{CStr, CString, c_char},
    fs,
    path::Path,
    process::ExitCode,
};

unsafe extern "C" {
    fn markall_editor(directory: *const c_char, path: *const c_char);
    fn ma_start(path: *const c_char, smoke: bool) -> i32;
}

fn catalog(root: &Path, dir: &Path, files: &mut Vec<String>, all: bool) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for item in entries.flatten() {
        let path = item.path();
        if item.file_name().to_string_lossy().starts_with('.') {
            continue;
        }
        let Ok(kind) = item.file_type() else { continue };
        if kind.is_dir() {
            if !matches!(
                item.file_name().to_str(),
                Some("node_modules" | "target" | "build" | "local_dist")
            ) {
                catalog(root, &path, files, all);
            }
        } else if kind.is_file() {
            let ext = path
                .extension()
                .and_then(|s| s.to_str())
                .unwrap_or_default()
                .to_ascii_lowercase();
            if matches!(
                ext.as_str(),
                "doc" | "docx" | "docm" | "dotx" | "dotm" | "rtfdoc"
            ) || (!all && !matches!(ext.as_str(), "ma" | "md" | "markdown" | "mw" | "txt"))
            {
                continue;
            }
            if let Some(p) = path.strip_prefix(root).ok().and_then(|p| p.to_str()) {
                files.push(p.to_owned());
            }
        }
    }
}

const EXAMPLES: &[(&str, &[u8])] = include!(concat!(env!("OUT_DIR"), "/examples.rs"));

fn copy_examples(directory: &Path) -> std::io::Result<()> {
    fs::create_dir(directory)?;
    fs::create_dir(directory.join("assets"))?;
    fs::create_dir(directory.join("Templates"))?;
    for (name, bytes) in EXAMPLES {
        fs::write(directory.join(name), bytes)?;
    }
    Ok(())
}

fn handle(request: Value) -> Value {
    if let Some(path) = request["copyExamples"].as_str() {
        return match copy_examples(Path::new(path)) {
            Ok(()) => json!({"ok":true}),
            Err(e) => json!({"error":e.to_string()}),
        };
    }
    if let Some(dir) = request["folder"].as_str() {
        let mut files = Vec::new();
        catalog(
            Path::new(dir),
            Path::new(dir),
            &mut files,
            request["all"] == true,
        );
        files.sort_unstable_by_key(|s| s.to_lowercase());
        return json!(files);
    }
    engine::render(
        request["source"].as_str().unwrap_or_default(),
        &request["values"],
    )
}

// AppKit passes a valid, NUL-terminated JSON string for the duration of the call.
// Every non-null result belongs to the caller until ma_free.
#[unsafe(no_mangle)]
unsafe extern "C" fn ma_request(raw: *const c_char) -> *mut c_char {
    if raw.is_null() {
        return std::ptr::null_mut();
    }
    let bytes = unsafe { CStr::from_ptr(raw) }.to_bytes();
    std::panic::catch_unwind(|| {
        let input = serde_json::from_slice(bytes).ok()?;
        CString::new(handle(input).to_string())
            .ok()
            .map(CString::into_raw)
    })
    .ok()
    .flatten()
    .unwrap_or(std::ptr::null_mut())
}

#[unsafe(no_mangle)]
unsafe extern "C" fn ma_free(raw: *mut c_char) {
    if !raw.is_null() {
        drop(unsafe { CString::from_raw(raw) });
    }
}

const EDITOR: &[(&str, &[u8])] = include!(concat!(env!("OUT_DIR"), "/editor.rs"));

fn editor(path: &str) -> std::io::Result<()> {
    use std::os::unix::fs::DirBuilderExt;
    let directory = std::env::temp_dir().join(format!(
        "markall-editor-{}-{}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    ));
    fs::DirBuilder::new().mode(0o700).create(&directory)?;
    let launch = || -> std::io::Result<()> {
        for (name, bytes) in EDITOR {
            let dest = directory.join(name);
            fs::create_dir_all(dest.parent().unwrap())?;
            fs::write(dest, bytes)?;
        }
        copy_examples(&directory.join("Examples"))?;
        let root = CString::new(directory.as_os_str().as_encoded_bytes())?;
        let file = CString::new(path)?;
        // Both strings remain alive throughout the synchronous SwiftUI event loop.
        unsafe { markall_editor(root.as_ptr(), file.as_ptr()) };
        Ok(())
    };
    let result = launch();
    let _ = fs::remove_dir_all(directory);
    result
}

fn main() -> ExitCode {
    let arg = std::env::args().nth(1).unwrap_or_default();
    match arg.as_str() {
        "--version" | "-V" => println!("markall-macos {}", env!("CARGO_PKG_VERSION")),
        "--help" | "-h" => println!(
            "markall-macos [FILE | FOLDER | --inspect FILE | --examples NEW_DIRECTORY | --version]"
        ),
        "--examples" => {
            let Some(path) = std::env::args_os().nth(2) else {
                eprintln!("Specify a new directory for the examples.");
                return ExitCode::FAILURE;
            };
            if let Err(e) = copy_examples(Path::new(&path)) {
                eprintln!("Cannot copy examples: {e}");
                return ExitCode::FAILURE;
            }
        }
        "--inspect" => {
            let path = std::env::args().nth(2).unwrap_or_default();
            match fs::read_to_string(&path) {
                Ok(s) => println!("{}", engine::render(&s, &Value::Null)),
                Err(e) => {
                    eprintln!("{path}: {e}");
                    return ExitCode::FAILURE;
                }
            }
        }
        "--lightweight" | "--smoke-test" => {
            let smoke = arg == "--smoke-test";
            let path = CString::new(if smoke {
                String::new()
            } else {
                std::env::args().nth(2).unwrap_or_default()
            })
            .unwrap();
            return ExitCode::from(unsafe { ma_start(path.as_ptr(), smoke) } as u8);
        }
        _ => {
            if let Err(error) = editor(&arg) {
                eprintln!("Cannot launch the editor: {error}");
                return ExitCode::FAILURE;
            }
        }
    }
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn examples_never_replace_existing_files() {
        let dir = std::env::temp_dir().join(format!("markall-examples-{}", std::process::id()));
        copy_examples(&dir).unwrap();
        assert!(dir.join("00 Start here.ma").is_file());
        assert!(dir.join("assets/pipeline.svg").is_file());
        fs::write(dir.join("00 Start here.ma"), "edited").unwrap();
        assert!(copy_examples(&dir).is_err());
        assert_eq!(
            fs::read_to_string(dir.join("00 Start here.ma")).unwrap(),
            "edited"
        );
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn catalog_skips_links_and_hidden_files() {
        let dir = std::env::temp_dir().join(format!("markall-test-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        fs::write(dir.join("report.ma"), "draft").unwrap();
        fs::write(dir.join(".private.ma"), "hidden").unwrap();
        std::os::unix::fs::symlink(&dir, dir.join("cycle")).unwrap();
        fs::write(dir.join("data.csv"), "a,b").unwrap();
        fs::write(dir.join("draft.docx"), "").unwrap();
        let result = handle(json!({"folder":dir}));
        assert_eq!(
            handle(json!({"folder":dir,"all":true})),
            json!(["data.csv", "report.ma"])
        );
        fs::remove_dir_all(dir).unwrap();
        assert_eq!(result, json!(["report.ma"]));
    }
}
