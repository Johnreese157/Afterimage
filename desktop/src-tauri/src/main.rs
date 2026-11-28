#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

use std::sync::{Arc, Mutex};
use tauri::Manager;
mod display;
mod closing;
mod savedat;

fn main() {
    let closing: closing::CloseState = Arc::new(Mutex::new(closing::Coordinator::default()));
    let page_closing = closing.clone();
    tauri::Builder::default()
        // Register first: repeated launch only reveals the existing main
        // window. Arguments never replace a practice or import a save.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                display::activate(&window);
            }
        }))
        .manage(display::DisplayState::default())
        .manage(display::StartupState::default())
        .manage(closing.clone())
        .invoke_handler(tauri::generate_handler![display::desktop_display,display::desktop_close,display::desktop_reference,closing::desktop_locale,closing::desktop_close_wait,closing::desktop_close_response,savedat::desktop_storage,savedat::desktop_settings])
        .plugin(tauri_plugin_opener::init())
        .setup(move |app| {
            let root=savedat::root(app).map_err(std::io::Error::other)?;
            app.manage(Arc::new(Mutex::new(savedat::Store::new(root))));
            let window = tauri::WebviewWindowBuilder::from_config(app, &app.config().app.windows[0])?
                // The page restores authoritative settings before first show.
                .visible(false)
                // Keep the exact vendored API bytes; omit its public-global
                // export when enclosing it in our restricted private bridge.
                .initialization_script(format!("(()=>{{{}\n{}\n{}\n}})();",
                    include_str!("../vendor/tauri-api.js").replace("window.__TAURI__=__TAURI_IIFE__;", ""),
                    include_str!("preferences.js"),include_str!("bridge.js")))
                .on_page_load(move |_, payload| {
                    if matches!(payload.event(), tauri::webview::PageLoadEvent::Started) {
                        if let Ok(mut state) = page_closing.lock() { state.page_started(); }
                    }
                })
                .on_navigation(|url| {
                    url.scheme() == "https" && url.host_str() == Some("tauri.localhost")
                        && matches!(url.path(), "/FE-100-LAB-v1.0.0.html" | "/optics-lab/dist/OPTICS-LAB.html")
                })
                .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
                .build()?;
            display::watch_startup(window);
            Ok(())
        })
        // Native WM_CLOSE bypasses beforeunload in the default host. Ask the
        // existing page listeners; never maintain a second copy of dirty state.
        .on_window_event({
            move |window, event| {
                if matches!(event, tauri::WindowEvent::Resized(_) | tauri::WindowEvent::Moved(_) | tauri::WindowEvent::ScaleFactorChanged {..}) {
                    if let Some(webview)=window.get_webview_window(window.label()) {let _=webview.eval("window.dispatchEvent(new Event('afterimage-display-change'))");}
                }
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    if let Some(webview) = window.get_webview_window(window.label()) {
                        closing::request(webview, closing.clone());
                    }
                }
                if matches!(event, tauri::WindowEvent::Destroyed) {
                    if let Ok(mut state) = closing.lock() { state.page_started(); }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("AFTERIMAGE desktop host failed");
}
