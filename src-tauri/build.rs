use std::env;
use std::fs;
use std::path::{Path, PathBuf};

fn main() {
    tauri_build::build();
    generate_site_assets();
    println!("cargo:rerun-if-changed=../site");
}

/// Maakt `site_assets.rs` met alle bestanden uit `../site`, zodat de testsite
/// in de executable zit en toch vanaf schijf te itereren blijft.
fn generate_site_assets() {
    let manifest = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let site = manifest.parent().expect("src-tauri heeft een parent").join("site");
    let out = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR")).join("site_assets.rs");

    let mut entries: Vec<(String, PathBuf)> = Vec::new();
    collect(&site, &site, &mut entries);
    entries.sort_by(|a, b| a.0.cmp(&b.0));

    let mut code = String::from("pub static SITE_ASSETS: &[(&str, &[u8])] = &[\n");
    for (name, path) in &entries {
        let literal = path.to_string_lossy().replace('\\', "/");
        code.push_str(&format!("    ({name:?}, include_bytes!({literal:?})),\n"));
    }
    code.push_str("];\n");
    fs::write(out, code).expect("site_assets.rs schrijven");
}

fn collect(root: &Path, dir: &Path, out: &mut Vec<(String, PathBuf)>) {
    let Ok(read) = fs::read_dir(dir) else {
        return;
    };
    for entry in read.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect(root, &path, out);
        } else if let Ok(relative) = path.strip_prefix(root) {
            let name = relative.to_string_lossy().replace('\\', "/");
            if !name.starts_with('.') {
                out.push((name, path));
            }
        }
    }
}
