# AI Editor — merk

Het logo is gemaakt in Blender 5.2 (zie `logo.blend` en `render.py`) en daarna als PNG aangeleverd.

## Bestanden

| Bestand | Gebruik |
| --- | --- |
| `logo-1024.png` | app-icoon, vierkant, transparant (23% transparantie rond de tegel) |
| `logo-lockup-1600.png` | liggend logo met woordmerk **AI EDITOR**, transparant |
| `logo.blend` | Blender-scène met glasmateriaal, camera en belichting |
| `render.py` | render-script (`blender -b logo.blend -P render.py`) |

## Kleuren

- Tegel: bijna zwart `#191612`, met zachte glans en een dunne lichtrand.
- Monogram: crème `#E9DCC8` met warme highlight.
- Accent: Studio040-rood `#C0271A` (de punt naast de I).
- Achtergrond: crème `#F5F1E8` of zwart; het logo staat op beide.

## Spacing en minimumformaat

- Vrije ruimte rond de tegel: minimaal 12% van de breedte.
- Beeldmerk: minimaal 24 px hoog; daaronder het monogram alleen gebruiken.
- Lockup: minimaal 120 px breed; het woordmerk is dan nog leesbaar.

## Gebruik in de app

- Header: `public/logo-mark.png` (31 px).
- App-icoon en taakbalk: `src-tauri/icons/*` (gegenereerd met `npx tauri icon branding/logo-1024.png`).
- De site gebruikt het Studio040-woordmerk; AI Editor staat daar in de AI-label en de reel-outro.
