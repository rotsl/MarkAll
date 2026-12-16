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
    fn ma_start(path: *const c_char, smoke: bool) -> i32;
}

fn catalog(root: &Path, dir: &Path, files: &mut Vec<String>) {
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
                catalog(root, &path, files);
            }
        } else if kind.is_file()
            && path.extension().and_then(|s| s.to_str()).is_some_and(|s| {
                matches!(
                    s.to_ascii_lowercase().as_str(),
                    "ma" | "md" | "markdown" | "mw" | "txt"
                )
            })
        {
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
        catalog(Path::new(dir), Path::new(dir), &mut files);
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
        _ => {
            let smoke = arg == "--smoke-test";
            let path = CString::new(if smoke { String::new() } else { arg }).unwrap();
            return ExitCode::from(unsafe { ma_start(path.as_ptr(), smoke) } as u8);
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
        let result = handle(json!({"folder":dir}));
        fs::remove_dir_all(dir).unwrap();
        assert_eq!(result, json!(["report.ma"]));
    }
}
