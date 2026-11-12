//! Ingebouwde testsite: een kleine HTTP-server op localhost die de dummy-site
//! serveert en de gepubliceerde artikelen uit `articles.json` leest.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::thread;
use std::time::{SystemTime, UNIX_EPOCH};

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};
use tiny_http::{Header, Response, Server};

include!(concat!(env!("OUT_DIR"), "/site_assets.rs"));

const MAX_ARTICLES: usize = 50;
const PORT_START: u16 = 8787;
const PORT_END: u16 = 8797;

static ARTICLES_LOCK: Mutex<()> = Mutex::new(());

/// URL van de draaiende testsite; leeg als hij niet gestart is.
pub struct SiteState {
    pub url: String,
}

pub fn url(app: &AppHandle) -> Result<String, String> {
    let state = app
        .try_state::<SiteState>()
        .ok_or_else(|| "De testsite is nog niet gestart.".to_string())?;
    if state.url.is_empty() {
        return Err("De testsite kon niet starten. Is poort 8787 vrij?".to_string());
    }
    Ok(state.url.clone())
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_data_dir()
        .map_err(|error| format!("Geen app-map: {error}"))
}

fn articles_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("articles.json"))
}

pub fn start(app: &AppHandle) -> Result<String, String> {
    let dir = data_dir(app)?.join("site");
    fs::create_dir_all(&dir).map_err(|error| format!("Site-map aanmaken: {error}"))?;
    sync_assets(&dir)?;
    let articles = articles_path(app)?;

    let mut last_error = String::new();
    for port in PORT_START..PORT_END {
        match Server::http(("127.0.0.1", port)) {
            Ok(server) => {
                let url = format!("http://127.0.0.1:{port}");
                let site_dir = dir.clone();
                let articles_file = articles.clone();
                thread::spawn(move || serve(server, site_dir, articles_file));
                return Ok(url);
            }
            Err(error) => last_error = error.to_string(),
        }
    }
    Err(format!("Kon de testsite niet starten: {last_error}"))
}

fn sync_assets(dir: &Path) -> Result<(), String> {
    for (name, bytes) in SITE_ASSETS.iter() {
        let path = dir.join(name);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|error| format!("Site-map: {error}"))?;
        }
        let same = fs::read(&path).map(|existing| existing == *bytes).unwrap_or(false);
        if !same {
            fs::write(&path, *bytes).map_err(|error| format!("{name} schrijven: {error}"))?;
        }
    }
    Ok(())
}

fn serve(server: Server, site: PathBuf, articles: PathBuf) {
    for request in server.incoming_requests() {
        let raw = request.url().to_string();
        let path = raw.split('?').next().unwrap_or("/").to_string();

        match path.as_str() {
            "/api/articles" => {
                let data = fs::read(&articles).unwrap_or_else(|_| b"[]".to_vec());
                respond(request, data, "application/json; charset=utf-8");
            }
            "/api/health" => {
                respond(request, br#"{"ok":true}"#.to_vec(), "application/json");
            }
            _ => {
                let relative = if path == "/" {
                    "index.html".to_string()
                } else {
                    path.trim_start_matches('/').to_string()
                };
                let candidate = site.join(&relative);
                if !relative.contains("..") && candidate.is_file() {
                    match fs::read(&candidate) {
                        Ok(bytes) => respond(request, bytes, mime_for(&relative)),
                        Err(_) => serve_index(request, &site),
                    }
                } else {
                    serve_index(request, &site);
                }
            }
        }
    }
}

fn serve_index(request: tiny_http::Request, site: &Path) {
    match fs::read(site.join("index.html")) {
        Ok(bytes) => respond(request, bytes, "text/html; charset=utf-8"),
        Err(_) => respond(request, b"testsite niet gevonden".to_vec(), "text/plain; charset=utf-8"),
    }
}

fn respond(request: tiny_http::Request, body: Vec<u8>, mime: &str) {
    let header = Header::from_bytes(&b"Content-Type"[..], mime.as_bytes())
        .expect("geldige content-type header");
    let cache = Header::from_bytes(&b"Cache-Control"[..], &b"no-store"[..])
        .expect("geldige cache header");
    let response = Response::from_data(body)
        .with_header(header)
        .with_header(cache)
        .with_status_code(200);
    let _ = request.respond(response);
}

fn mime_for(name: &str) -> &'static str {
    let lower = name.to_ascii_lowercase();
    if lower.ends_with(".html") {
        "text/html; charset=utf-8"
    } else if lower.ends_with(".css") {
        "text/css; charset=utf-8"
    } else if lower.ends_with(".js") {
        "text/javascript; charset=utf-8"
    } else if lower.ends_with(".json") {
        "application/json; charset=utf-8"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".woff2") {
        "font/woff2"
    } else if lower.ends_with(".woff") {
        "font/woff"
    } else if lower.ends_with(".mp3") {
        "audio/mpeg"
    } else {
        "application/octet-stream"
    }
}

fn read_list(path: &Path) -> Vec<Value> {
    fs::read(path)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<Value>(&bytes).ok())
        .and_then(|value| value.as_array().cloned())
        .unwrap_or_default()
}

fn write_list(path: &Path, list: &[Value]) -> Result<(), String> {
    let bytes = serde_json::to_vec_pretty(&Value::Array(list.to_vec()))
        .map_err(|error| format!("Artikelen serialiseren: {error}"))?;
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, bytes).map_err(|error| format!("Artikelen schrijven: {error}"))?;
    fs::rename(&temp, path).map_err(|error| format!("Artikelen opslaan: {error}"))?;
    Ok(())
}

fn now_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0)
}

/// Publiceert een artikel op de testsite. De frontend levert een volledig
/// record (id, createdAt, article, outputs, checks, meta, audio, reelStatus).
pub fn publish(app: &AppHandle, payload: Value) -> Result<Value, String> {
    let path = articles_path(app)?;
    let _guard = ARTICLES_LOCK.lock().unwrap_or_else(|poisoned| poisoned.into_inner());

    let mut record = payload;
    if !record.is_object() {
        return Err("Ongeldig artikel.".to_string());
    }

    let id = record
        .get("id")
        .and_then(Value::as_str)
        .map(str::to_string)
        .unwrap_or_else(|| format!("a{}", now_ms()));
    record["id"] = json!(id);
    if record.get("createdAt").is_none() {
        record["createdAt"] = json!(format!("{}", now_ms()));
    }
    if record.get("reelStatus").is_none() {
        record["reelStatus"] = json!("pending");
    }

    let mut list = read_list(&path);
    list.retain(|item| item.get("id").and_then(Value::as_str) != Some(id.as_str()));
    list.insert(0, record);
    list.truncate(MAX_ARTICLES);
    write_list(&path, &list)?;

    let base = url(app).unwrap_or_default();
    let link = if base.is_empty() {
        String::new()
    } else {
        format!("{base}/#/artikel/{id}")
    };
    Ok(json!({ "id": id, "url": link }))
}

/// Koppelt een gegenereerde reel aan een gepubliceerd artikel.
pub fn attach_reel(app: &AppHandle, id: &str, reel: Value) -> Result<(), String> {
    let path = articles_path(app)?;
    let _guard = ARTICLES_LOCK.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    let mut list = read_list(&path);
    let mut found = false;

    for item in list.iter_mut() {
        if item.get("id").and_then(Value::as_str) == Some(id) {
            item["reel"] = reel.clone();
            item["reelStatus"] = json!("ready");
            found = true;
        }
    }
    if !found {
        return Err("Artikel niet gevonden op de testsite.".to_string());
    }
    write_list(&path, &list)
}

pub fn list(app: &AppHandle) -> Result<Value, String> {
    let path = articles_path(app)?;
    Ok(Value::Array(read_list(&path)))
}
