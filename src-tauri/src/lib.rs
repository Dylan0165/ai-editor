//! Story Blocks — Tauri-backend voor Studio040.
//!
//! Alle commando's worden geregistreerd in [`run`] en vanuit de React-frontend
//! aangeroepen met `invoke()` uit `@tauri-apps/api/core`.
//!
//! De app bewaart haar gegevens in `%APPDATA%\nl.studio040.storyblocks`:
//! - `config.json` met de instellingen (API-sleutels worden nooit naar de
//!   frontend teruggestuurd, alleen `hasApiKey`/`hasKey`-booleans);
//! - `runs.json` met de herkomst-records, nieuwste eerst, maximaal 60 stuks.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager};

mod site;

/// Maximum aantal bewaarde herkomst-records in `runs.json`.
const MAX_RUNS: usize = 60;
/// ElevenLabs accepteert maximaal 5000 tekens per verzoek.
const MAX_TTS_CHARS: usize = 5000;
/// Lengte van de foutbody die we in een foutmelding meesturen.
const ERROR_BODY_LIMIT: usize = 400;

const CHAT_TIMEOUT: Duration = Duration::from_secs(120);
const TTS_TIMEOUT: Duration = Duration::from_secs(120);
const VOICES_TIMEOUT: Duration = Duration::from_secs(30);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(20);

const DEFAULT_BASE_URL: &str = "https://api.deepseek.com";
const DEFAULT_MODEL: &str = "deepseek-chat";
const DEFAULT_ELEVEN_MODEL: &str = "eleven_multilingual_v2";

const MSG_ELEVEN_NO_KEY: &str =
    "ElevenLabs is nog niet gekoppeld. Voeg een API-sleutel toe bij Instellingen.";
const MSG_TTS_NO_VOICE: &str = "Er is nog geen stem gekozen. Kies een stem bij Instellingen.";

/// Voorkeursvolgorde voor het opbouwen van een stemomschrijving uit labels.
const LABEL_ORDER: [&str; 5] = ["gender", "accent", "use_case", "description", "age"];

/// Start de Tauri-applicatie.
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let handle = app.handle().clone();
            match site::start(&handle) {
                Ok(url) => {
                    handle.manage(site::SiteState { url: url.clone() });
                    // De dummy-site opent automatisch in de browser, zoals gevraagd.
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(900));
                        let _ = open_external_url(&url);
                    });
                }
                Err(error) => {
                    eprintln!("testsite: {error}");
                    handle.manage(site::SiteState { url: String::new() });
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            chat,
            eleven_tts,
            eleven_voices,
            save_run,
            list_runs,
            clear_runs,
            open_url,
            app_paths,
            site_url,
            open_site,
            publish_article,
            attach_reel,
            list_published
        ])
        .run(tauri::generate_context!())
        .expect("AI Editor kon niet worden gestart");
}

// ---------------------------------------------------------------------------
// Testsitepublicatie
// ---------------------------------------------------------------------------

#[tauri::command]
fn site_url(app: AppHandle) -> Result<String, String> {
    site::url(&app)
}

#[tauri::command]
fn open_site(app: AppHandle) -> Result<String, String> {
    let url = site::url(&app)?;
    open_external_url(&url)?;
    Ok(url)
}

#[tauri::command]
fn publish_article(app: AppHandle, payload: Value) -> Result<Value, String> {
    site::publish(&app, payload)
}

#[tauri::command]
fn attach_reel(app: AppHandle, id: String, reel: Value) -> Result<(), String> {
    site::attach_reel(&app, &id, reel)
}

#[tauri::command]
fn list_published(app: AppHandle) -> Result<Value, String> {
    site::list(&app)
}

// ---------------------------------------------------------------------------
// Instellingen
// ---------------------------------------------------------------------------

/// Inhoud van `config.json`. Velden zijn camelCase in JSON.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Config {
    provider: String,
    model: String,
    base_url: String,
    api_key: String,
    eleven_key: String,
    eleven_voice: String,
    /// Alleen voor de UI; wordt nooit als sleutel gebruikt.
    eleven_voice_name: String,
    eleven_model: String,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            provider: "local".to_string(),
            model: DEFAULT_MODEL.to_string(),
            base_url: DEFAULT_BASE_URL.to_string(),
            api_key: String::new(),
            eleven_key: String::new(),
            eleven_voice: String::new(),
            eleven_voice_name: String::new(),
            eleven_model: DEFAULT_ELEVEN_MODEL.to_string(),
        }
    }
}

impl Config {
    /// Bouwt het veilige view voor de frontend: nooit sleutels, alleen booleans.
    fn view(&self) -> SettingsView {
        SettingsView {
            provider: self.provider.clone(),
            model: self.model.clone(),
            base_url: self.base_url.clone(),
            has_api_key: !self.api_key.trim().is_empty(),
            eleven: ElevenView {
                has_key: !self.eleven_key.trim().is_empty(),
                voice_id: self.eleven_voice.clone(),
                voice_name: self.eleven_voice_name.clone(),
                model: self.eleven_model.clone(),
            },
        }
    }

    /// Past een patch toe. `None` (weggelaten of `null`) laat een sleutel staan,
    /// een lege string wist hem en een niet-lege string slaat hem op.
    fn apply_patch(&mut self, patch: SettingsPatch) {
        if let Some(value) = patch.provider {
            self.provider = value.trim().to_string();
        }
        if let Some(value) = patch.model {
            self.model = value.trim().to_string();
        }
        if let Some(value) = patch.base_url {
            self.base_url = value.trim().to_string();
        }
        if let Some(value) = patch.api_key {
            self.api_key = value.trim().to_string();
        }
        if let Some(value) = patch.eleven_key {
            self.eleven_key = value.trim().to_string();
        }
        if let Some(value) = patch.eleven_voice {
            self.eleven_voice = value.trim().to_string();
        }
        if let Some(value) = patch.eleven_voice_name {
            self.eleven_voice_name = value.trim().to_string();
        }
        if let Some(value) = patch.eleven_model {
            self.eleven_model = value.trim().to_string();
        }
    }

    /// De API-sleutel voor de chat: expliciet meegegeven sleutel gaat voor.
    fn chat_api_key(&self, explicit: Option<&str>) -> String {
        pick_value(explicit, &self.api_key, "")
    }
}

/// Instellingen zoals de frontend ze ziet.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsView {
    provider: String,
    model: String,
    base_url: String,
    has_api_key: bool,
    eleven: ElevenView,
}

/// ElevenLabs-deel van [`SettingsView`].
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ElevenView {
    has_key: bool,
    voice_id: String,
    voice_name: String,
    model: String,
}

/// Gedeeltelijke update van de instellingen.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SettingsPatch {
    provider: Option<String>,
    model: Option<String>,
    base_url: Option<String>,
    /// `null` of weglaten = behouden, `""` = wissen, anders opslaan.
    api_key: Option<String>,
    /// `null` of weglaten = behouden, `""` = wissen, anders opslaan.
    eleven_key: Option<String>,
    eleven_voice: Option<String>,
    eleven_voice_name: Option<String>,
    eleven_model: Option<String>,
}

// ---------------------------------------------------------------------------
// Chat en tekst-naar-spraak
// ---------------------------------------------------------------------------

/// Eén bericht in de chatgeschiedenis.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TtsResult {
    mime: String,
    audio_base64: String,
    chars: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Voice {
    id: String,
    name: String,
    description: String,
    category: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppPaths {
    data_dir: String,
    runs_file: String,
    config_file: String,
}

#[derive(Serialize)]
struct ChatRequest<'a> {
    model: &'a str,
    messages: &'a [ChatMessage],
    temperature: f32,
    stream: bool,
    response_format: ResponseFormat,
}

#[derive(Serialize)]
struct ResponseFormat {
    #[serde(rename = "type")]
    kind: &'static str,
}

#[derive(Serialize)]
struct TtsRequest<'a> {
    text: &'a str,
    model_id: &'a str,
    voice_settings: VoiceSettings,
}

#[derive(Serialize)]
struct VoiceSettings {
    stability: f32,
    similarity_boost: f32,
    style: f32,
    use_speaker_boost: bool,
}

// ---------------------------------------------------------------------------
// Bestandsopslag
// ---------------------------------------------------------------------------

static CONFIG_LOCK: Mutex<()> = Mutex::new(());
static RUNS_LOCK: Mutex<()> = Mutex::new(());

fn lock_config() -> MutexGuard<'static, ()> {
    CONFIG_LOCK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn lock_runs() -> MutexGuard<'static, ()> {
    RUNS_LOCK
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

struct DataPaths {
    dir: PathBuf,
    config: PathBuf,
    runs: PathBuf,
}

/// Bepaalt de app-datamap (`%APPDATA%\nl.studio040.storyblocks`) en de bestanden.
fn data_paths(app: &AppHandle) -> Result<DataPaths, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|err| format!("Kon de gegevensmap van de app niet bepalen: {err}"))?;
    Ok(DataPaths {
        config: dir.join("config.json"),
        runs: dir.join("runs.json"),
        dir,
    })
}

fn ensure_dir(dir: &Path) -> Result<(), String> {
    fs::create_dir_all(dir)
        .map_err(|err| format!("Kon de map {} niet aanmaken: {err}", dir.display()))
}

/// Leest en parseert JSON. Ontbrekende of corrupte bestanden geven `None`.
fn read_json(path: &Path) -> Option<Value> {
    let raw = match fs::read_to_string(path) {
        Ok(raw) => raw,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return None,
        Err(err) => {
            eprintln!("[story-blocks] kon {} niet lezen: {err}", path.display());
            return None;
        }
    };
    match serde_json::from_str(&raw) {
        Ok(value) => Some(value),
        Err(err) => {
            eprintln!(
                "[story-blocks] {} bevat geen geldige JSON, val terug op standaardwaarden: {err}",
                path.display()
            );
            None
        }
    }
}

/// Schrijft een bestand atomair: eerst naar een tijdelijk bestand, dan rename.
fn write_atomic(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let dir = path.parent().ok_or_else(|| {
        std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            "pad zonder bovenliggende map",
        )
    })?;
    fs::create_dir_all(dir)?;

    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("data.json");
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_nanos())
        .unwrap_or(0);
    let temp_path = dir.join(format!(".{file_name}.{}.{stamp}.tmp", std::process::id()));

    {
        let mut file = fs::File::create(&temp_path)?;
        file.write_all(bytes)?;
        file.sync_all()?;
    }

    match fs::rename(&temp_path, path) {
        Ok(()) => Ok(()),
        Err(err) => {
            let _ = fs::remove_file(&temp_path);
            Err(err)
        }
    }
}

fn load_config(app: &AppHandle) -> Config {
    let path = match data_paths(app) {
        Ok(paths) => paths.config,
        Err(err) => {
            eprintln!("[story-blocks] {err}");
            return Config::default();
        }
    };
    match read_json(&path) {
        Some(value) => serde_json::from_value::<Config>(value).unwrap_or_else(|err| {
            eprintln!(
                "[story-blocks] {} heeft een onverwacht schema, val terug op standaardwaarden: {err}",
                path.display()
            );
            Config::default()
        }),
        None => Config::default(),
    }
}

fn persist_config(app: &AppHandle, config: &Config) -> Result<(), String> {
    let paths = data_paths(app)?;
    ensure_dir(&paths.dir)?;
    let mut bytes = serde_json::to_vec_pretty(config)
        .map_err(|err| format!("Kon de instellingen niet omzetten naar JSON: {err}"))?;
    bytes.push(b'\n');
    write_atomic(&paths.config, &bytes)
        .map_err(|err| format!("Kon de instellingen niet opslaan: {err}"))
}

fn load_runs_file(path: &Path) -> Vec<Value> {
    match read_json(path) {
        Some(Value::Array(runs)) => runs,
        Some(_) => {
            eprintln!(
                "[story-blocks] {} bevat geen JSON-array met herkomst-records, val terug op een lege lijst",
                path.display()
            );
            Vec::new()
        }
        None => Vec::new(),
    }
}

// ---------------------------------------------------------------------------
// Commando's
// ---------------------------------------------------------------------------

/// Geeft de instellingen terug zonder ooit sleutels prijs te geven.
#[tauri::command]
fn get_settings(app: AppHandle) -> Result<SettingsView, String> {
    Ok(load_config(&app).view())
}

/// Past de instellingen aan en geeft het nieuwe veilige view terug.
#[tauri::command]
fn save_settings(app: AppHandle, patch: SettingsPatch) -> Result<SettingsView, String> {
    let _guard = lock_config();
    let mut config = load_config(&app);
    config.apply_patch(patch);
    persist_config(&app, &config)?;
    Ok(config.view())
}

/// Stuurt de berichten naar een OpenAI-compatibel `/chat/completions`-endpoint.
#[tauri::command(rename_all = "camelCase")]
async fn chat(
    app: AppHandle,
    messages: Vec<ChatMessage>,
    base_url: Option<String>,
    model: Option<String>,
    api_key: Option<String>,
) -> Result<String, String> {
    if messages.is_empty() {
        return Err("Er zijn nog geen berichten om te versturen.".to_string());
    }

    let config = load_config(&app);
    let base_url = pick_value(base_url.as_deref(), &config.base_url, DEFAULT_BASE_URL);
    if !is_http_url(&base_url) {
        return Err("De API-basis-URL moet beginnen met http:// of https://.".to_string());
    }
    let model = pick_value(model.as_deref(), &config.model, DEFAULT_MODEL);
    let api_key = config.chat_api_key(api_key.as_deref());
    let endpoint = chat_endpoint(&base_url);

    let mut request = http_client(CHAT_TIMEOUT)?
        .post(endpoint)
        .json(&ChatRequest {
            model: &model,
            messages: &messages,
            temperature: 0.2,
            stream: false,
            response_format: ResponseFormat {
                kind: "json_object",
            },
        });

    // Zonder sleutel toch proberen: lokale OpenAI-compatibele servers hebben er
    // vaak geen nodig. De foutmelding van de dienst vertelt de rest.
    if !api_key.is_empty() {
        request = request.bearer_auth(api_key);
    }

    let response = request
        .send()
        .await
        .map_err(|err| format!("Kon de AI-dienst niet bereiken: {err}"))?;
    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|err| format!("Kon het antwoord van de AI-dienst niet lezen: {err}"))?;

    if !status.is_success() {
        return Err(http_error("De AI-dienst", status.as_u16(), &body));
    }

    let payload: Value = serde_json::from_str(&body)
        .map_err(|_| "De AI-dienst stuurde geen geldig JSON-antwoord.".to_string())?;

    if let Some(error) = payload.get("error") {
        let detail = error
            .get("message")
            .and_then(Value::as_str)
            .unwrap_or("onbekende fout");
        return Err(format!(
            "De AI-dienst gaf een fout terug: {}",
            truncate_chars(detail.trim(), ERROR_BODY_LIMIT)
        ));
    }

    extract_content(&payload)
        .ok_or_else(|| "De AI-dienst stuurde een onverwacht antwoord zonder inhoud.".to_string())
}

/// Zet tekst om naar spraak via ElevenLabs.
#[tauri::command(rename_all = "camelCase")]
async fn eleven_tts(
    app: AppHandle,
    text: String,
    voice_id: Option<String>,
    model_id: Option<String>,
) -> Result<TtsResult, String> {
    let config = load_config(&app);
    let api_key = config.eleven_key.trim().to_string();
    if api_key.is_empty() {
        return Err(MSG_ELEVEN_NO_KEY.to_string());
    }

    let voice_id = pick_value(voice_id.as_deref(), &config.eleven_voice, "");
    if voice_id.is_empty() {
        return Err(MSG_TTS_NO_VOICE.to_string());
    }
    if !is_valid_voice_id(&voice_id) {
        return Err(
            "De gekozen stem is ongeldig. Kies opnieuw een stem bij Instellingen.".to_string(),
        );
    }

    let model_id = pick_value(
        model_id.as_deref(),
        &config.eleven_model,
        DEFAULT_ELEVEN_MODEL,
    );

    let chars = text.chars().count();
    if chars == 0 {
        return Err("Er is nog geen tekst om in te spreken.".to_string());
    }
    if chars > MAX_TTS_CHARS {
        return Err(format!(
            "De tekst is te lang voor ElevenLabs ({chars} tekens). Maak de tekst korter dan {MAX_TTS_CHARS} tekens."
        ));
    }

    let url = format!(
        "https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=mp3_44100_128"
    );
    let response = http_client(TTS_TIMEOUT)?
        .post(url)
        .header("xi-api-key", &api_key)
        .header(reqwest::header::ACCEPT, "audio/mpeg")
        .json(&TtsRequest {
            text: &text,
            model_id: &model_id,
            voice_settings: VoiceSettings {
                stability: 0.45,
                similarity_boost: 0.75,
                style: 0.15,
                use_speaker_boost: true,
            },
        })
        .send()
        .await
        .map_err(|err| format!("Kon ElevenLabs niet bereiken: {err}"))?;

    let status = response.status();
    let mime = mime_from_content_type(
        response
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .and_then(|value| value.to_str().ok()),
    );

    if !status.is_success() {
        let body = response.text().await.unwrap_or_default();
        return Err(http_error("ElevenLabs", status.as_u16(), &body));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|err| format!("Kon de audio van ElevenLabs niet lezen: {err}"))?;
    if bytes.is_empty() {
        return Err("ElevenLabs stuurde geen audio terug.".to_string());
    }

    Ok(TtsResult {
        mime,
        audio_base64: BASE64.encode(&bytes),
        chars,
    })
}

/// Haalt de beschikbare ElevenLabs-stemmen op.
#[tauri::command]
async fn eleven_voices(app: AppHandle) -> Result<Vec<Voice>, String> {
    let config = load_config(&app);
    let api_key = config.eleven_key.trim().to_string();
    if api_key.is_empty() {
        return Err(MSG_ELEVEN_NO_KEY.to_string());
    }

    let response = http_client(VOICES_TIMEOUT)?
        .get("https://api.elevenlabs.io/v1/voices")
        .header("xi-api-key", api_key)
        .send()
        .await
        .map_err(|err| format!("Kon ElevenLabs niet bereiken: {err}"))?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|err| format!("Kon de stemmen van ElevenLabs niet lezen: {err}"))?;

    if !status.is_success() {
        return Err(http_error("ElevenLabs", status.as_u16(), &body));
    }

    let payload: Value = serde_json::from_str(&body)
        .map_err(|_| "ElevenLabs stuurde geen geldig JSON-antwoord.".to_string())?;
    Ok(parse_voices(&payload))
}

/// Bewaart een herkomst-record, nieuwste eerst, maximaal 60 stuks.
#[tauri::command]
fn save_run(app: AppHandle, run: Value) -> Result<(), String> {
    let paths = data_paths(&app)?;
    ensure_dir(&paths.dir)?;
    let _guard = lock_runs();

    let mut runs = load_runs_file(&paths.runs);
    runs.insert(0, run);
    runs.truncate(MAX_RUNS);

    let bytes = serde_json::to_vec(&runs)
        .map_err(|err| format!("Kon de herkomst-records niet omzetten naar JSON: {err}"))?;
    write_atomic(&paths.runs, &bytes)
        .map_err(|err| format!("Kon de herkomst-records niet opslaan: {err}"))
}

/// Geeft de bewaarde herkomst-records terug, nieuwste eerst.
#[tauri::command]
fn list_runs(app: AppHandle) -> Result<Vec<Value>, String> {
    let paths = data_paths(&app)?;
    let _guard = lock_runs();
    Ok(load_runs_file(&paths.runs))
}

/// Wist alle bewaarde herkomst-records.
#[tauri::command]
fn clear_runs(app: AppHandle) -> Result<(), String> {
    let paths = data_paths(&app)?;
    ensure_dir(&paths.dir)?;
    let _guard = lock_runs();
    write_atomic(&paths.runs, b"[]")
        .map_err(|err| format!("Kon de herkomst-records niet wissen: {err}"))
}

/// Opent een http(s)-link in de standaardbrowser.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    let url = validate_external_url(&url)?;
    open_external_url(&url)
}

/// Geeft de paden van de gegevensmap en de opslagbestanden terug.
#[tauri::command]
fn app_paths(app: AppHandle) -> Result<AppPaths, String> {
    let paths = data_paths(&app)?;
    Ok(AppPaths {
        data_dir: path_string(&paths.dir),
        runs_file: path_string(&paths.runs),
        config_file: path_string(&paths.config),
    })
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn http_client(timeout: Duration) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(timeout)
        .connect_timeout(CONNECT_TIMEOUT)
        .user_agent("Studio040-Story-Blocks/0.1.0")
        .build()
        .map_err(|err| format!("Kon de netwerkverbinding niet voorbereiden: {err}"))
}

/// Kiest de eerste niet-lege waarde: expliciet, opgeslagen, standaard.
fn pick_value(explicit: Option<&str>, stored: &str, fallback: &str) -> String {
    explicit
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .or_else(|| {
            let stored = stored.trim();
            (!stored.is_empty()).then_some(stored)
        })
        .unwrap_or(fallback)
        .to_string()
}

/// Bouwt het chat-endpoint. Voegt nooit een tweede `/v1` toe en laat een
/// base-url die al op `/chat/completions` eindigt ongemoeid.
fn chat_endpoint(base_url: &str) -> String {
    let base = base_url.trim().trim_end_matches('/');
    if base.ends_with("/chat/completions") {
        base.to_string()
    } else {
        format!("{base}/chat/completions")
    }
}

/// Controleert of een string met http:// of https:// begint.
fn is_http_url(url: &str) -> bool {
    let lower = url.trim().to_ascii_lowercase();
    match lower
        .strip_prefix("http://")
        .or_else(|| lower.strip_prefix("https://"))
    {
        Some(rest) => !rest.trim().is_empty(),
        None => false,
    }
}

/// Valideert een link voordat hij aan de shell wordt gegeven.
fn validate_external_url(input: &str) -> Result<String, String> {
    let url = input.trim();
    if !is_http_url(url) {
        return Err("Alleen http- en https-links kunnen worden geopend.".to_string());
    }
    if url
        .chars()
        .any(|character| character == '"' || character == '\\' || character.is_control())
    {
        return Err("Deze link kan niet veilig worden geopend.".to_string());
    }
    Ok(url.to_string())
}

/// Opent een link via de standaardbrowser. De URL is al gevalideerd en wordt
/// tussen dubbele quotes aan `start` meegegeven, zodat shell-metatekens in de
/// URL geen commando kunnen worden.
fn open_external_url(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;

        /// Voorkomt een kort flitsend consolevenster bij een GUI-app.
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        let mut command = std::process::Command::new("cmd");
        command.raw_arg(format!("/C start \"\" \"{url}\""));
        command.creation_flags(CREATE_NO_WINDOW);
        command
            .status()
            .map_err(|err| format!("Kon de link niet openen: {err}"))?;
        Ok(())
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(url)
            .status()
            .map_err(|err| format!("Kon de link niet openen: {err}"))?;
        Ok(())
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(url)
            .status()
            .map_err(|err| format!("Kon de link niet openen: {err}"))?;
        Ok(())
    }

    #[cfg(not(any(windows, target_os = "macos", unix)))]
    {
        let _ = url;
        Err("Links openen wordt op dit platform niet ondersteund.".to_string())
    }
}

/// Maakt een nette foutmelding met statuscode en de eerste 400 tekens van de body.
fn http_error(service: &str, status: u16, body: &str) -> String {
    let detail = truncate_chars(body.trim(), ERROR_BODY_LIMIT);
    if detail.is_empty() {
        format!("{service} gaf een fout terug (HTTP {status}).")
    } else {
        format!("{service} gaf een fout terug (HTTP {status}): {detail}")
    }
}

/// Kort tekst af op een aantal tekens (niet bytes), veilig voor UTF-8.
fn truncate_chars(input: &str, max_chars: usize) -> String {
    if input.chars().count() <= max_chars {
        return input.to_string();
    }
    input.chars().take(max_chars).collect()
}

/// Haalt `choices[0].message.content` uit een chat-antwoord.
fn extract_content(payload: &Value) -> Option<String> {
    let content = payload
        .get("choices")?
        .as_array()?
        .first()?
        .get("message")?
        .get("content")?;

    match content {
        Value::String(text) => Some(text.clone()),
        Value::Array(parts) => {
            let text: String = parts
                .iter()
                .filter_map(|part| part.get("text").and_then(Value::as_str))
                .collect();
            (!text.is_empty()).then_some(text)
        }
        _ => None,
    }
}

/// Bepaalt het mime-type uit de content-type-header, met `audio/mpeg` als default.
fn mime_from_content_type(content_type: Option<&str>) -> String {
    content_type
        .map(|value| value.split(';').next().unwrap_or_default().trim())
        .filter(|value| !value.is_empty())
        .unwrap_or("audio/mpeg")
        .to_string()
}

fn is_valid_voice_id(voice_id: &str) -> bool {
    !voice_id.is_empty()
        && voice_id.chars().all(|character| {
            character.is_ascii_alphanumeric() || character == '-' || character == '_'
        })
}

/// Leest de stemmenlijst uit het ElevenLabs-antwoord.
fn parse_voices(payload: &Value) -> Vec<Voice> {
    let items = payload
        .get("voices")
        .and_then(Value::as_array)
        .or_else(|| payload.as_array());

    let Some(items) = items else {
        return Vec::new();
    };

    items
        .iter()
        .filter_map(|item| {
            let id = item.get("voice_id").and_then(Value::as_str)?.to_string();
            let name = item
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or("Naamloze stem")
                .to_string();
            let category = item
                .get("category")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .to_string();
            let description =
                build_description(item.get("labels").and_then(Value::as_object), &category);
            Some(Voice {
                id,
                name,
                description,
                category,
            })
        })
        .collect()
}

/// Maakt "vrouw · Nederlands · nieuws" van de labels, of valt terug op category.
fn build_description(labels: Option<&serde_json::Map<String, Value>>, category: &str) -> String {
    let mut parts: Vec<String> = Vec::new();

    if let Some(labels) = labels {
        for key in LABEL_ORDER {
            if let Some(value) = labels.get(key).and_then(Value::as_str) {
                push_label(&mut parts, value);
            }
        }

        let mut rest: Vec<(&String, &Value)> = labels
            .iter()
            .filter(|(key, _)| !LABEL_ORDER.contains(&key.as_str()))
            .collect();
        rest.sort_by(|(left, _), (right, _)| left.cmp(right));
        for (_, value) in rest {
            if let Some(value) = value.as_str() {
                push_label(&mut parts, value);
            }
        }
    }

    if parts.is_empty() {
        category.trim().to_string()
    } else {
        parts.join(" · ")
    }
}

fn push_label(parts: &mut Vec<String>, value: &str) {
    let value = value.trim();
    if !value.is_empty() && !parts.iter().any(|part| part.eq_ignore_ascii_case(value)) {
        parts.push(value.to_string());
    }
}

fn path_string(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn chat_endpoint_werkt_voor_deepseek_en_openai() {
        assert_eq!(
            chat_endpoint("https://api.deepseek.com"),
            "https://api.deepseek.com/chat/completions"
        );
        assert_eq!(
            chat_endpoint("https://api.deepseek.com/"),
            "https://api.deepseek.com/chat/completions"
        );
        assert_eq!(
            chat_endpoint("https://api.openai.com/v1"),
            "https://api.openai.com/v1/chat/completions"
        );
        assert_eq!(
            chat_endpoint("  https://api.openai.com/v1///  "),
            "https://api.openai.com/v1/chat/completions"
        );
    }

    #[test]
    fn chat_endpoint_voegt_geen_tweede_pad_toe() {
        assert_eq!(
            chat_endpoint("https://lokaal.test/v1/chat/completions"),
            "https://lokaal.test/v1/chat/completions"
        );
    }

    #[test]
    fn urls_met_http_schema_worden_geaccepteerd() {
        assert!(is_http_url("https://studio040.nl"));
        assert!(is_http_url("HTTP://studio040.nl"));
        assert!(is_http_url("http://x"));
        assert!(is_http_url("  http://127.0.0.1:1420  "));
        assert!(!is_http_url("ftp://studio040.nl"));
        assert!(!is_http_url("javascript:alert(1)"));
        assert!(!is_http_url("https://"));
        assert!(!is_http_url("https://   "));
        assert!(!is_http_url(""));
    }

    #[test]
    fn open_url_weigert_onveilige_links() {
        assert!(validate_external_url("https://studio040.nl/nieuws?a=1&b=2").is_ok());
        assert!(validate_external_url("https://nl.wikipedia.org/wiki/Studio040").is_ok());
        assert!(validate_external_url("https://studio040.nl/%20").is_ok());
        assert!(validate_external_url("file:///C:/Windows/System32/calc.exe").is_err());
        assert!(validate_external_url("https://studio040.nl/\" & calc.exe").is_err());
        assert!(validate_external_url("https://studio040.nl/\ncalc").is_err());
    }

    #[test]
    fn truncate_chars_telt_tekens_en_geeft_geen_paniek() {
        assert_eq!(truncate_chars("abc", 5), "abc");
        assert_eq!(truncate_chars("abcdef", 4), "abcd");
        assert_eq!(truncate_chars("", 10), "");
        let kort = truncate_chars("🎙️ Nederlands nieuws", 3);
        assert_eq!(kort.chars().count(), 3);
        assert!(kort.starts_with('🎙'));
        let lang = "a".repeat(ERROR_BODY_LIMIT + 50);
        assert_eq!(
            truncate_chars(&lang, ERROR_BODY_LIMIT).chars().count(),
            ERROR_BODY_LIMIT
        );
    }

    #[test]
    fn mime_komt_uit_content_type_of_valt_terug_op_mp3() {
        assert_eq!(
            mime_from_content_type(Some("audio/mpeg; charset=utf-8")),
            "audio/mpeg"
        );
        assert_eq!(mime_from_content_type(Some("audio/wav")), "audio/wav");
        assert_eq!(mime_from_content_type(Some("  ")), "audio/mpeg");
        assert_eq!(mime_from_content_type(None), "audio/mpeg");
    }

    #[test]
    fn stemomschrijving_gebruikt_alleen_niet_lege_labels() {
        let labels = json!({
            "gender": "vrouw",
            "accent": "Nederlands",
            "use_case": "nieuws",
            "age": "",
            "description": "   "
        });
        let labels = labels.as_object().unwrap();
        assert_eq!(
            build_description(Some(labels), "premade"),
            "vrouw · Nederlands · nieuws"
        );
        assert_eq!(build_description(None, "premade"), "premade");
        assert_eq!(
            build_description(Some(&serde_json::Map::new()), "gekloond"),
            "gekloond"
        );
    }

    #[test]
    fn patch_met_null_of_weglaten_behoudt_de_sleutel() {
        let mut config = Config {
            api_key: "sk-bestaand".to_string(),
            eleven_key: "el-bestaand".to_string(),
            ..Config::default()
        };

        let patch: SettingsPatch =
            serde_json::from_value(json!({ "provider": "openai", "apiKey": null })).unwrap();
        config.apply_patch(patch);

        assert_eq!(config.provider, "openai");
        assert_eq!(config.api_key, "sk-bestaand");
        assert_eq!(config.eleven_key, "el-bestaand");

        let patch: SettingsPatch = serde_json::from_value(json!({})).unwrap();
        config.apply_patch(patch);
        assert_eq!(config.api_key, "sk-bestaand");
    }

    #[test]
    fn patch_met_lege_string_wist_de_sleutel() {
        let mut config = Config {
            api_key: "sk-bestaand".to_string(),
            eleven_key: "el-bestaand".to_string(),
            ..Config::default()
        };

        let patch: SettingsPatch =
            serde_json::from_value(json!({ "apiKey": "", "elevenKey": "" })).unwrap();
        config.apply_patch(patch);

        assert!(config.api_key.is_empty());
        assert!(config.eleven_key.is_empty());
    }

    #[test]
    fn patch_slaat_nieuwe_sleutel_en_stemnaam_op() {
        let mut config = Config::default();
        let patch: SettingsPatch = serde_json::from_value(json!({
            "apiKey": "  sk-nieuw  ",
            "elevenKey": "el-nieuw",
            "elevenVoice": "voice-123",
            "elevenVoiceName": "Nina",
            "elevenModel": "eleven_turbo_v2_5"
        }))
        .unwrap();
        config.apply_patch(patch);

        assert_eq!(config.api_key, "sk-nieuw");
        assert_eq!(config.eleven_key, "el-nieuw");
        assert_eq!(config.eleven_voice, "voice-123");
        assert_eq!(config.eleven_voice_name, "Nina");
        assert_eq!(config.eleven_model, "eleven_turbo_v2_5");
    }

    #[test]
    fn view_bevat_geen_sleutels() {
        let config = Config {
            api_key: "sk-geheim".to_string(),
            eleven_key: "el-geheim".to_string(),
            eleven_voice_name: "Nina".to_string(),
            ..Config::default()
        };
        let view = config.view();

        assert!(view.has_api_key);
        assert!(view.eleven.has_key);
        assert_eq!(view.eleven.voice_name, "Nina");

        let json = serde_json::to_value(view).unwrap();
        assert_eq!(json["hasApiKey"], true);
        assert_eq!(json["eleven"]["hasKey"], true);
        assert_eq!(json["eleven"]["voiceName"], "Nina");
        let serialized = json.to_string();
        assert!(!serialized.contains("sk-geheim"));
        assert!(!serialized.contains("el-geheim"));
        assert!(!serialized.contains("apiKey"));
    }

    #[test]
    fn config_vult_ontbrekende_velden_met_standaardwaarden() {
        let config: Config =
            serde_json::from_value(json!({ "provider": "openai", "apiKey": "sk-x" })).unwrap();
        assert_eq!(config.provider, "openai");
        assert_eq!(config.model, DEFAULT_MODEL);
        assert_eq!(config.base_url, DEFAULT_BASE_URL);
        assert_eq!(config.eleven_model, DEFAULT_ELEVEN_MODEL);
        assert!(config.eleven_voice.is_empty());
    }

    #[test]
    fn voice_ids_met_rare_tekens_worden_geweigerd() {
        assert!(is_valid_voice_id("21m00Tcm4TlvDq8ikWAM"));
        assert!(is_valid_voice_id("stem_01-test"));
        assert!(!is_valid_voice_id(""));
        assert!(!is_valid_voice_id("../ander/pad"));
        assert!(!is_valid_voice_id("stem 1"));
    }

    #[test]
    fn stemmenlijst_wordt_geparsed() {
        let payload = json!({
            "voices": [
                {
                    "voice_id": "abc123",
                    "name": "Nina",
                    "category": "premade",
                    "labels": { "gender": "vrouw", "accent": "Nederlands", "use_case": "nieuws" }
                },
                { "voice_id": "def456", "name": "Zonder labels", "category": "cloned" }
            ]
        });
        let voices = parse_voices(&payload);

        assert_eq!(voices.len(), 2);
        assert_eq!(voices[0].id, "abc123");
        assert_eq!(voices[0].description, "vrouw · Nederlands · nieuws");
        assert_eq!(voices[1].description, "cloned");
        assert_eq!(voices[1].category, "cloned");
    }

    #[test]
    fn chat_antwoord_met_tekstdelen_wordt_samengevoegd() {
        let payload = json!({
            "choices": [{
                "message": {
                    "role": "assistant",
                    "content": [
                        { "type": "text", "text": "Hallo " },
                        { "type": "text", "text": "Studio040" }
                    ]
                }
            }]
        });
        assert_eq!(
            extract_content(&payload).as_deref(),
            Some("Hallo Studio040")
        );
    }
}
