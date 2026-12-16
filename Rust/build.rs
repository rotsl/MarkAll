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
