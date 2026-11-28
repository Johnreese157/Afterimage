//! Native window adapter only. Preferences live in the separate settings store,
//! never in the simulation/archive schema or an arbitrary page-provided path.
use serde::{Deserialize, Serialize};
use std::sync::{Mutex, atomic::{AtomicBool, Ordering}};
use tauri::{LogicalSize, Manager, PhysicalPosition, State, WebviewWindow};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Preference { mode: String, width: u32, height: u32 }
impl Default for Preference {
    fn default() -> Self { Self { mode: "windowed".into(), width: 1440, height: 900 } }
}
#[derive(Default)]
pub struct Memory { initialized: bool, preference: Preference, monitor: Option<String> }
pub type DisplayState = Mutex<Memory>;
pub type StartupState = AtomicBool;

fn reveal(window: &WebviewWindow) -> Result<(), String> {
    let ready = window.state::<StartupState>();
    if !ready.load(Ordering::Acquire) {
        window.show().map_err(|e|e.to_string())?;
        ready.store(true, Ordering::Release);
        let _ = window.set_focus();
    }
    Ok(())
}
pub fn activate(window: &WebviewWindow) {
    // A second launch must not expose the hidden startup window prematurely.
    if window.state::<StartupState>().load(Ordering::Acquire) {
        let _ = window.show();
        if window.is_minimized().unwrap_or(false) { let _ = window.unminimize(); }
        let _ = window.set_focus();
    }
}
pub fn watch_startup(window: WebviewWindow) {
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(15));
        if !window.state::<StartupState>().load(Ordering::Acquire) {
            // A failed page/bridge must not leave an invisible running app.
            // Serialize with restore so its intermediate sizes stay hidden.
            let state = window.state::<DisplayState>();
            let _guard = state.lock();
            if !window.state::<StartupState>().load(Ordering::Acquire) {
                eprintln!("Startup display restore timed out; revealing the available window");
                let _ = reveal(&window);
            }
        }
    });
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Actual {
    mode: String, minimized: bool, logical: [f64; 2], physical: [u32; 2],
    monitor: [u32; 2], work_area: [u32; 2], scale: f64, windowed: [u32; 2],
}
pub(super) fn check(window: &WebviewWindow) -> Result<(), String> {
    let url=window.url().map_err(|e|e.to_string())?;
    if window.label() != "main" || url.scheme() != "https" || url.host_str() != Some("tauri.localhost") ||
      !matches!(url.path(), "/FE-100-LAB-v1.0.0.html" | "/optics-lab/dist/OPTICS-LAB.html") {
        return Err("Command origin is not an AFTERIMAGE document".into());
    }
    Ok(())
}
fn actual(window: &WebviewWindow, memory: &mut Memory) -> Result<Actual,String> {
    let scale=window.scale_factor().map_err(|e|e.to_string())?;
    let size=window.inner_size().map_err(|e|e.to_string())?;
    let monitor=window.current_monitor().map_err(|e|e.to_string())?.or(window.primary_monitor().map_err(|e|e.to_string())?).ok_or("No monitor available")?;
    let minimized=window.is_minimized().map_err(|e|e.to_string())?;
    let mode=if window.is_fullscreen().map_err(|e|e.to_string())? {"fullscreen"} else if window.is_maximized().map_err(|e|e.to_string())? {"maximized"} else {"windowed"};
    let logical=[size.width as f64/scale,size.height as f64/scale];
    if mode=="windowed" && !minimized && logical[0]>=320.0 && logical[1]>=240.0 {
        memory.preference.width=logical[0].round() as u32;
        memory.preference.height=logical[1].round() as u32;
    }
    memory.preference.mode=mode.into();
    Ok(Actual { mode:mode.into(),minimized,logical,physical:[size.width,size.height],monitor:[monitor.size().width,monitor.size().height],work_area:[monitor.work_area().size.width,monitor.work_area().size.height],scale,windowed:[memory.preference.width,memory.preference.height] })
}
fn valid(p: &Preference) -> bool {
    matches!(p.mode.as_str(), "windowed" | "maximized" | "fullscreen") && (320..=7680).contains(&p.width) && (240..=4320).contains(&p.height)
}
pub fn clamp_size(width:u32,height:u32,work:[u32;2],scale:f64)->[u32;2] {
    // Reserve non-client frame and taskbar work area; these are client sizes.
    let cap=[((work[0] as f64/scale)-32.0).max(1.0) as u32,((work[1] as f64/scale)-72.0).max(1.0) as u32];
    [width.min(cap[0]).max(1),height.min(cap[1]).max(1)]
}
fn apply(window:&WebviewWindow,p:&Preference)->Result<(),String> {
    let monitor=window.current_monitor().map_err(|e|e.to_string())?.or(window.primary_monitor().map_err(|e|e.to_string())?).ok_or("No monitor available")?;
    let area=monitor.work_area();let scale=monitor.scale_factor();
    let size=clamp_size(p.width,p.height,[area.size.width,area.size.height],scale);
    window.set_fullscreen(false).map_err(|e|e.to_string())?;
    window.unmaximize().map_err(|e|e.to_string())?;
    window.set_min_size(Some(LogicalSize::new(800u32.min(size[0]),600u32.min(size[1])))).map_err(|e|e.to_string())?;
    window.set_size(LogicalSize::new(size[0],size[1])).map_err(|e|e.to_string())?;
    let outer=window.outer_size().map_err(|e|e.to_string())?;
    window.set_position(PhysicalPosition::new(area.position.x+((area.size.width.saturating_sub(outer.width))/2) as i32,area.position.y+((area.size.height.saturating_sub(outer.height))/2) as i32)).map_err(|e|e.to_string())?;
    match p.mode.as_str() { "fullscreen"=>window.set_fullscreen(true),"maximized"=>window.maximize(),_=>Ok(()) }.map_err(|e|e.to_string())
}
#[tauri::command]
pub async fn desktop_display(window:WebviewWindow,state:State<'_,DisplayState>,operation:String,preference:Option<Preference>)->Result<Actual,String> {
    check(&window)?;
    let mut memory=state.lock().map_err(|_|"Display state unavailable")?;
    match operation.as_str() {
        "restore" if !memory.initialized => {
            let p=preference.filter(valid).unwrap_or_default();memory.initialized=true;memory.preference=p.clone();
            let restored=apply(&window,&p);
            // Reveal only after the target mode is applied. Also reveal on an
            // adapter error so the existing settings error UI remains usable.
            let shown=reveal(&window);
            restored?;shown?;
        }
        "apply" => {
            let p=preference.filter(valid).ok_or("Invalid window preference")?;
            memory.preference=p.clone();apply(&window,&p)?;
        }
        "read" | "restore" => {},
        _=>return Err("Unsupported display operation".into()),
    }
    // Re-check a changed monitor/work area/DPI. Never restore screen positions
    // from storage; center a clamped client area on the current live monitor.
    let current=window.current_monitor().map_err(|e|e.to_string())?;
    let offscreen=current.is_none();
    let monitor=current.or(window.primary_monitor().map_err(|e|e.to_string())?).ok_or("No monitor available")?;
    let signature=format!("{:?}:{:?}:{:?}:{}",monitor.position(),monitor.size(),monitor.work_area(),monitor.scale_factor());
    if memory.initialized && (offscreen || memory.monitor.as_ref().is_some_and(|old|old!=&signature)) && !window.is_minimized().map_err(|e|e.to_string())? {
        apply(&window,&memory.preference.clone())?;
    }
    memory.monitor=Some(signature);
    actual(&window,&mut memory)
}
#[tauri::command]
pub async fn desktop_close(window:WebviewWindow)->Result<(),String> {check(&window)?;window.close().map_err(|e|e.to_string())}
#[tauri::command]
pub async fn desktop_reference(window:WebviewWindow,url:String)->Result<(),String> {
    use tauri_plugin_opener::OpenerExt;
    check(&window)?;let parsed=tauri::Url::parse(&url).map_err(|e|e.to_string())?;
    if !matches!(parsed.scheme(),"http"|"https") || parsed.host_str()==Some("tauri.localhost") || !parsed.username().is_empty() || parsed.password().is_some() {return Err("Invalid reference URL".into());}
    window.app_handle().opener().open_url(parsed.as_str(),None::<&str>).map_err(|e|e.to_string())
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn dimensions_are_client_logical_and_clamped_at_dpi(){assert_eq!(clamp_size(1920,1080,[1920,1040],1.0),[1888,968]);assert_eq!(clamp_size(1600,900,[1920,1040],1.5),[1248,621]);assert_eq!(clamp_size(1920,1080,[1920,1040],2.0),[928,448]);}
    #[test] fn corrupt_preferences_rejected(){for mode in ["exclusive","borderless","", "FULLSCREEN"] {assert!(!valid(&Preference{mode:mode.into(),..Preference::default()}));}assert!(!valid(&Preference{width:0,..Preference::default()}));assert!(valid(&Preference::default()));}
}
