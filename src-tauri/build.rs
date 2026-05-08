use std::fs;
use std::path::PathBuf;

fn main() {
    let target = std::env::var("TARGET").expect("TARGET env var should be set by Cargo");
    println!("cargo:rustc-env=LOCALFLOW_TARGET={target}");
    let manifest_dir = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").expect("missing manifest dir"));
    let binaries_dir = manifest_dir.join("binaries");
    let extension = if target.contains("windows") { ".exe" } else { "" };
    let sidecar_name = format!("localflow-mcp-{target}{extension}");
    let sidecar_path = binaries_dir.join(sidecar_name);

    if !sidecar_path.exists() {
        fs::create_dir_all(&binaries_dir).expect("failed to create binaries directory");
        fs::write(&sidecar_path, []).expect("failed to create MCP sidecar placeholder");
    }

    tauri_build::build()
}
