fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["desktop_display", "desktop_close", "desktop_reference", "desktop_locale", "desktop_close_wait", "desktop_close_response", "desktop_storage", "desktop_settings"])
    )).expect("failed to build restricted desktop permissions");
}
