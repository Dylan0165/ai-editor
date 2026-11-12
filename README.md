# AI Editor — Studio040

Lokale redactietool die van één Nederlands nieuwsartikel vijf stukken voor vier kanalen maakt — pushmelding, vijf bullets, lange tekst, Engels en een radioscript — met controle, goedkeuring, publicatie op een lokale testsite, een reel-feed en ElevenLabs-audio.

De app is een **React + Vite**-frontend in een **Tauri 2**-desktopapp, met een kleine ingebouwde webserver voor de dummy-site.

## Snel starten

```powershell
cd D:\studio040
npm install
npm run tauri dev        # ontwikkeling (opent de app)
```

Productie-build:

```powershell
npm run tauri build -- --no-bundle
# resultaat: src-tauri\target\release\story-blocks.exe
```

De app start bij het opstarten automatisch de testsite op `http://127.0.0.1:8787` en opent die in de browser. Is 8787 bezet, dan probeert hij 8788–8796.

## Wat zit waar

| Tab | Functie |
| --- | --- |
| **Samenvatten** | artikel plakken of voorbeeld laden, blokken, push/bullets/diep, controles, goedkeuren |
| **Vertalen** | Nederlands naast Engels concept, beide bewerkbaar |
| **Audio** | radioscript met tijdcodes, ElevenLabs-stem, speler |
| **Publicatie** | artikel op de testsite, AI-label en herkomst, reel-status |
| **Wiki** | handleiding in de app |

## Testsite

- `http://127.0.0.1:8787` — home met glass-dashboard en nieuwsfeed
- `#/artikel/<id>` — artikel in NL/EN, audio, AI-label, herkomst
- `#/reels` — verticale reel-feed met door DeepSeek geschreven scènes

De site haalt data op via `GET /api/articles` en werkt elke 4 seconden bij. Publiceren schrijft eerst het artikel; de reel volgt enkele seconden later. De site leest rechtstreeks uit `articles.json`, dus na een herstart staat alles er nog.

## Opslag (persistent)

Alles staat in `%APPDATA%\nl.studio040.storyblocks\`:

```
config.json      instellingen en API-sleutels
runs.json        herkomst per generatie (max. 60)
articles.json    gepubliceerde artikelen, audio en reels (max. 50)
site\            de geserveerde testsite
```

Back-uppen = die map kopiëren.

## Sleutels

Instellingen → Model / ElevenLabs. De sleutels worden alleen lokaal in `config.json` bewaard en nooit naar de UI teruggestuurd. De app ondersteunt:

- **DeepSeek** (`deepseek-chat`, standaard)
- **Eigen OpenAI-compatibel endpoint** (bijv. lokaal)
- **Alleen lokaal** — extractieve engine zonder netwerk (EN is dan een regelgebaseerd concept)

## Demo (5 minuten)

1. Open de app; de testsite opent vanzelf in de browser.
2. Laat het voorbeeld “Wijkcentra Eindhoven” staan en klik **Maak vier vormen** (Ctrl+Enter). Wijs op de voortgangsbalk.
3. Scrol door push, bullets en diep; laat de controles zien en druk op **Klaar voor redactie** (Ctrl+Shift+Enter).
4. Ga naar **Publicatie** en klik **Publiceer op testsite** (Ctrl+P). Het artikel staat er direct; de reel volgt.
5. Laat de site zien: artikel NL/EN met AI-label en herkomst, daarna **Reels** (scroll/peiltjestoetsen) en de audio-speler.
6. Optioneel: **Wiki** openen om de werking te tonen.

## Projectstructuur

```
src/                 React-frontend (views, componenten, engine)
src/lib/             tekstengine, checks, model-prompt, reel-generatie, bridge
src-tauri/           Tauri-backend + testsite-server (site.rs)
site/                dummy-site (HTML/CSS/JS), wordt in de exe ingebouwd
branding/            Blender-logo en renders
```

## Beperkingen

- De testsite is bedoeld voor demo’s: hij luistert alleen op `127.0.0.1` en heeft geen authenticatie.
- De reel is een HTML/CSS-motion-visual, geen gerenderde video.
- ElevenLabs kost tekens per inspraak; de teller staat in het Audio-tabblad.

## Windows Defender

De exe is niet ondertekend. Defender kan hem ten onrechte als `Trojan:Win32/Bearfoos.A!ml` bestempelen (valse positieve, bekend bij compacte Rust/Tauri-binary’s). Herstel hem via Windows-beveiliging → Beschermingsgeschiedenis, of voeg de app-map toe aan de uitsluitingen. De app doet lokaal alleen bestandsopslag, een server op `127.0.0.1:8787` en HTTPS-aanroepen naar DeepSeek/ElevenLabs.
