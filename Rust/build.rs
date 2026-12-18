// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

use std::{env, path::PathBuf, process::Command};

fn main() {
    assert_eq!(
        env::var("TARGET").unwrap(),
        "aarch64-apple-darwin",
        "MarkAll requires an Apple silicon Mac"
    );
    build_editor();
    println!("cargo:rerun-if-changed=src/window.m");
    println!("cargo:rerun-if-changed=Examples");
    let mut entries = String::from("&[\n");
    let catalog = std::fs::read_to_string("Examples/catalog.txt").unwrap();
    for name in catalog
        .lines()
        .filter(|s| !s.starts_with('#') && !s.is_empty())
    {
        assert!(
            std::path::Path::new(name)
                .components()
                .all(|c| matches!(c, std::path::Component::Normal(_)))
        );
        let path = std::fs::canonicalize(format!("Examples/{name}")).unwrap();
        assert!(path.starts_with(std::fs::canonicalize("Examples").unwrap()));
        entries.push_str(&format!("({name:?}, include_bytes!({path:?}) as &[u8]),\n"));
    }
    entries.push(']');
    std::fs::write(
        PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("examples.rs"),
        entries,
    )
    .unwrap();
    let object = PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("window.o");
    let status = Command::new("xcrun")
        .args([
            "--sdk",
            "macosx",
            "clang",
            "-arch",
            "arm64",
            "-mmacosx-version-min=14.0",
            "-fobjc-arc",
            "-O2",
            "-Wall",
            "-c",
            "src/window.m",
            "-o",
        ])
        .arg(&object)
        .status()
        .expect("Install the Xcode Command Line Tools");
    assert!(status.success());
    println!("cargo:rustc-link-arg={}", object.display());
    println!("cargo:rustc-link-lib=framework=AppKit");
    println!("cargo:rustc-link-lib=framework=Foundation");
    println!("cargo:rustc-link-lib=objc");
    println!("cargo:rustc-link-arg=-mmacosx-version-min=14.0");
}

// Compile the same sources for a checkout and for the unpacked crate.
fn build_editor() {
    use std::fs;
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    for name in [
        "Shared",
        "Templates",
        "web",
        "AppInfo.plist",
        "THIRD_PARTY_NOTICES.md",
        "LICENSES",
    ] {
        println!("cargo:rerun-if-changed={name}");
    }
    let web = out.join("web");
    if web.exists() {
        fs::remove_dir_all(&web).unwrap();
    }
    fs::create_dir_all(&web).unwrap();
    assert!(
        Command::new("cp")
            .args(["-RL", "web/."])
            .arg(&web)
            .status()
            .unwrap()
            .success()
    );
    for args in [
        ["ci", "--ignore-scripts", "--no-audit", "--no-fund"],
        ["run", "build", "--silent", "--if-present"],
    ] {
        assert!(
            Command::new("npm")
                .args(args)
                .current_dir(&web)
                .status()
                .expect("Install Node.js with npm")
                .success()
        );
    }
    let mut assets = String::from("&[\n");
    let mut add = |file: PathBuf, name: &str| {
        let file = fs::canonicalize(file).unwrap();
        assets.push_str(&format!("({name:?}, include_bytes!({file:?}) as &[u8]),\n"));
    };
    for name in [
        "renderer.html",
        "mathjax-config.js",
        "vendor/mermaid.min.js",
        "vendor/mathjax-tex-svg.js",
        "dist/browser-bridge.js",
        "dist/workspace.js",
        "dist/webview.js",
    ] {
        add(web.join(name), name);
    }
    add("THIRD_PARTY_NOTICES.md".into(), "THIRD_PARTY_NOTICES.md");
    for folder in ["Templates", "LICENSES", "web/styles"] {
        for file in fs::read_dir(folder).unwrap() {
            let path = file.unwrap().path();
            if !path.is_file() || path.file_name().unwrap().to_string_lossy().starts_with('.') {
                continue;
            }
            add(
                path.clone(),
                path.strip_prefix("web").unwrap_or(&path).to_str().unwrap(),
            );
        }
    }
    assets.push(']');
    fs::write(out.join("editor.rs"), assets).unwrap();
    let object = out.join("shared-editor.o");
    let sources = fs::read_dir("Shared")
        .unwrap()
        .map(|e| e.unwrap().path())
        .filter(|p| p.extension().is_some_and(|s| s == "swift"));
    assert!(
        Command::new("xcrun")
            .args([
                "--sdk",
                "macosx",
                "swiftc",
                "-swift-version",
                "5",
                "-parse-as-library",
                "-target",
                "arm64-apple-macosx14.0",
                "-D",
                "MARKALL_RUST",
                "-whole-module-optimization",
                "-O",
                "-emit-object"
            ])
            .args(sources)
            .arg("-o")
            .arg(&object)
            .status()
            .unwrap()
            .success()
    );
    println!("cargo:rustc-link-arg={}", object.display());
    let sdk = Command::new("xcrun")
        .args(["--sdk", "macosx", "--show-sdk-path"])
        .output()
        .unwrap();
    println!(
        "cargo:rustc-link-search=native={}/usr/lib/swift",
        String::from_utf8(sdk.stdout).unwrap().trim()
    );
    let swift = Command::new("xcrun")
        .args(["--find", "swiftc"])
        .output()
        .unwrap();
    let compiler = PathBuf::from(String::from_utf8(swift.stdout).unwrap().trim());
    println!(
        "cargo:rustc-link-search=native={}/lib/swift/macosx",
        compiler.parent().unwrap().parent().unwrap().display()
    );
    // Rust release builds use -nodefaultlibs. Swift emits platform version
    // checks supplied by the selected Xcode toolchain's compiler runtime.
    let clang = Command::new("xcrun")
        .args(["clang", "-print-resource-dir"])
        .output()
        .unwrap();
    assert!(clang.status.success());
    println!(
        "cargo:rustc-link-arg={}/lib/darwin/libclang_rt.osx.a",
        String::from_utf8(clang.stdout).unwrap().trim()
    );
    println!("cargo:rustc-link-arg=-Wl,-rpath,/usr/lib/swift");
    let info = fs::read_to_string("AppInfo.plist")
        .unwrap()
        .replace("$(PRODUCT_BUNDLE_IDENTIFIER)", "com.rotsl.markall.rust")
        .replace("$(EXECUTABLE_NAME)", "markall-macos")
        .replace("$(MARKETING_VERSION)", env!("CARGO_PKG_VERSION"))
        .replace("$(CURRENT_PROJECT_VERSION)", "2");
    let plist = out.join("Info.plist");
    fs::write(&plist, info).unwrap();
    println!(
        "cargo:rustc-link-arg=-Wl,-sectcreate,__TEXT,__info_plist,{}",
        plist.display()
    );
}
