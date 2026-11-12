# Tijdelijke iconen

Deze bestanden zijn **placeholders** zodat `cargo check` en `cargo build` op
Windows kunnen slagen. `tauri-build` heeft `icons/icon.ico` nodig voor de
Windows-resources; de overige bestanden zijn verplicht volgens
`tauri.conf.json`.

Vervang ze door echte Studio040-iconen met bijvoorbeeld:

```powershell
npm run tauri icon .\pad\naar\studio040-logo.png
```

Dat commando overschrijft de bestanden in deze map. Verwijder daarna de
placeholder-afbeeldingen die je niet gebruikt.
