// Verbergt het consolevenster in release-builds; in debug blijft het zichtbaar.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    story_blocks_lib::run()
}
