// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

use std::{env, path::PathBuf, process::Command};

fn main() {
    assert_eq!(
        env::var("TARGET").unwrap(),
        "aarch64-apple-darwin",
        "MarkAll requires an Apple silicon Mac"
    );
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
