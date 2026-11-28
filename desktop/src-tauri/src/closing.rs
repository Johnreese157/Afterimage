//! Native close-request lifetime only. The existing page guard remains the
//! authority for ready/busy/dirty; a timeout never grants permission to close.
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{State, WebviewWindow};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Ticket { epoch: u64, serial: u64 }
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
enum Language { #[default] Chinese, English, Japanese }
impl Language {
    fn parse(value: &str) -> Option<Self> {
        match value { "zh" | "zh-CN" => Some(Self::Chinese), "en" => Some(Self::English), "ja" => Some(Self::Japanese), _ => None }
    }
    fn unavailable(self) -> &'static str {
        match self {
            Self::Chinese => "界面暂时没有响应，无法确认数据状态。\n\n本次退出已取消，应用保持打开；没有强制终止保存。\n界面恢复后，请先保存，再重新退出。",
            Self::English => "The interface is not responding, so the data state could not be confirmed.\n\nThis close request was cancelled. The app remains open; no save was forcibly interrupted.\nWhen the interface recovers, save your work and try closing again.",
            Self::Japanese => "画面から応答がなく、データの状態を確認できません。\n\n今回の終了操作は取り消されました。アプリは開いたままで、保存を強制終了していません。\n画面が復帰したら、保存してから再度終了してください。",
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Outcome { Ignore, Allow, Cancelled, Busy, Unavailable }
#[derive(Default)]
pub struct Coordinator { epoch: u64, serial: u64, pending: Option<Ticket>, prompting: bool, notice: bool, language: Language }
pub type CloseState = Arc<Mutex<Coordinator>>;
impl Coordinator {
    pub fn page_started(&mut self) { self.epoch = self.epoch.wrapping_add(1); self.pending = None; self.prompting = false; }
    fn begin(&mut self) -> Option<Ticket> {
        if self.pending.is_some() || self.notice { return None; }
        self.serial = self.serial.wrapping_add(1);
        let ticket = Ticket { epoch: self.epoch, serial: self.serial };
        self.pending = Some(ticket); self.prompting = false; Some(ticket)
    }
    fn active(&self, ticket: Ticket) -> bool { self.pending == Some(ticket) }
    fn prompt(&mut self, ticket: Ticket, waiting: bool) { if self.active(ticket) { self.prompting = waiting; } }
    fn resolve(&mut self, ticket: Ticket, reply: &str) -> Outcome {
        if !self.active(ticket) { return Outcome::Ignore; }
        if reply == "3" { self.prompting = true; return Outcome::Ignore; }
        self.pending = None; self.prompting = false;
        match reply {
            "1" => Outcome::Allow,
            "2" => Outcome::Cancelled,
            "0" => Outcome::Busy,
            _ => { self.notice = true; Outcome::Unavailable }
        }
    }
    fn expire(&mut self, ticket: Ticket) -> bool {
        if !self.active(ticket) { return false; }
        self.pending = None; self.prompting = false; self.notice = true; true
    }
}

#[tauri::command]
pub fn desktop_close_response(window: WebviewWindow, state: State<'_, CloseState>, epoch: u64, serial: u64, reply: u8) -> Result<(), String> {
    super::display::check(&window)?;
    if reply > 2 { return Err("Invalid close response".into()); }
    let outcome = state.lock().map_err(|_| "Close state unavailable")?.resolve(Ticket { epoch, serial }, &reply.to_string());
    match outcome {
        Outcome::Allow => { window.destroy().map_err(|e| e.to_string())?; },
        Outcome::Busy => { let _ = window.eval("window.dispatchEvent(new Event('afterimage-close-blocked'))"); },
        _ => {},
    }
    Ok(())
}

// This only pauses the watchdog for this exact request's existing confirmation.
// It never grants close permission or changes business/dirty state.
#[tauri::command]
pub fn desktop_close_wait(window: WebviewWindow, state: State<'_, CloseState>, epoch: u64, serial: u64, waiting: bool) -> Result<(), String> {
    super::display::check(&window)?;
    state.lock().map_err(|_| "Close state unavailable")?.prompt(Ticket { epoch, serial }, waiting);
    Ok(())
}

#[tauri::command]
pub async fn desktop_locale(window: WebviewWindow, state: State<'_, CloseState>, language: String) -> Result<(), String> {
    super::display::check(&window)?;
    let language = Language::parse(&language).ok_or("Unsupported native notice language")?;
    state.lock().map_err(|_| "Close state unavailable")?.language = language;
    Ok(())
}

fn notice(owner: isize, state: CloseState) {
    // An owned Windows notice works without the renderer. Only acknowledge is
    // offered: unknown/pending data never gains a force-close escape hatch.
    std::thread::spawn(move || {
        let language = state.lock().map(|s| s.language).unwrap_or_default();
        let text: Vec<u16> = language.unavailable().encode_utf16().chain(Some(0)).collect();
        let title: Vec<u16> = "AFTERIMAGE".encode_utf16().chain(Some(0)).collect();
        #[cfg(windows)] unsafe {
            use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_OK, MB_ICONWARNING, MB_SETFOREGROUND};
            MessageBoxW(owner as _, text.as_ptr(), title.as_ptr(), MB_OK | MB_ICONWARNING | MB_SETFOREGROUND);
        }
        if let Ok(mut s) = state.lock() { s.notice = false; }
    });
}

pub fn request(window: WebviewWindow, state: CloseState) {
    let ticket = match state.lock().ok().and_then(|mut s| s.begin()) { Some(t) => t, None => return };
    #[cfg(windows)]
    let owner = match window.hwnd() { Ok(hwnd) => hwnd.0 as isize, Err(_) => { if let Ok(mut s) = state.lock() { s.resolve(ticket, "2"); } return; } };
    #[cfg(not(windows))]
    let owner = 0;
    let target = window.clone();
    let completed = state.clone();
    let deadline = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() + 5000;
    let script = format!("(()=>{{const nativeCloseTicket={{epoch:{},serial:{}}},nativeCloseDeadline={};return {};}})()", ticket.epoch, ticket.serial, deadline, include_str!("close-guard.js"));
    let failed = window.eval_with_callback(script, move |reply| {
        let outcome = completed.lock().map(|mut s| s.resolve(ticket, &reply)).unwrap_or(Outcome::Ignore);
        match outcome {
            Outcome::Allow => { let _ = target.destroy(); },
            Outcome::Busy => { let _ = target.eval("window.dispatchEvent(new Event('afterimage-close-blocked'))"); },
            Outcome::Unavailable => notice(owner, completed.clone()),
            _ => {},
        }
    }).is_err();
    if failed {
        if state.lock().map(|mut s| s.expire(ticket)).unwrap_or(false) { notice(owner, state); }
        return;
    }
    std::thread::spawn(move || {
        let mut responding_since = Instant::now();
        loop {
            std::thread::sleep(Duration::from_millis(250));
            let (active, prompting) = state.lock().map(|s| (s.active(ticket), s.prompting)).unwrap_or((false, false));
            if !active { return; }
            if prompting { responding_since = Instant::now(); continue; }
            // Native file dialogs disable their owner. WebView2's script
            // confirmation instead uses the exact request's prompt handshake.
            #[cfg(windows)]
            if unsafe { windows_sys::Win32::UI::Input::KeyboardAndMouse::IsWindowEnabled(owner as _) } == 0 {
                responding_since = Instant::now(); continue;
            }
            if responding_since.elapsed() >= Duration::from_secs(5) {
                if state.lock().map(|mut s| s.expire(ticket)).unwrap_or(false) { notice(owner, state); }
                return;
            }
        }
    });
}

#[cfg(test)] mod tests {
    use super::*;
    #[test] fn only_current_prompt_can_pause_watchdog() {
        let mut s = Coordinator::default(); let old = s.begin().unwrap();
        s.prompt(old, true); assert!(s.prompting);
        assert_eq!(s.resolve(old, "2"), Outcome::Cancelled); assert!(!s.prompting);
        let current = s.begin().unwrap(); s.prompt(old, true); assert!(!s.prompting);
        s.prompt(current, true); assert!(s.prompting);
        s.prompt(old, false); assert!(s.prompting);
        s.prompt(current, false); assert!(!s.prompting);
        s.page_started(); s.prompt(current, true); assert!(!s.prompting);
    }
    #[test] fn busy_and_cancel_never_authorize_close() {
        let mut s = Coordinator::default();
        let first = s.begin().unwrap(); assert!(s.begin().is_none());
        assert_eq!(s.resolve(first, "0"), Outcome::Busy);
        let second = s.begin().unwrap(); assert_eq!(s.resolve(second, "2"), Outcome::Cancelled);
        assert!(s.begin().is_some());
    }
    #[test] fn timeout_invalidates_even_a_late_permission_and_requires_fresh_request() {
        let mut s = Coordinator::default(); let old = s.begin().unwrap();
        assert!(s.expire(old)); assert!(s.begin().is_none());
        assert_eq!(s.resolve(old, "1"), Outcome::Ignore);
        s.notice = false; let current = s.begin().unwrap();
        assert_eq!(s.resolve(old, "1"), Outcome::Ignore); assert!(s.active(current));
        assert_eq!(s.resolve(current, "1"), Outcome::Allow);
    }
    #[test] fn navigation_discards_old_callbacks_without_clearing_new_request() {
        let mut s = Coordinator::default(); let old = s.begin().unwrap(); s.page_started();
        let current = s.begin().unwrap(); assert!(!s.expire(old));
        assert_eq!(s.resolve(old, "1"), Outcome::Ignore); assert!(s.active(current));
        assert_eq!(s.resolve(current, "0"), Outcome::Busy);
    }
    #[test] fn malformed_reply_fails_closed_and_shows_one_notice() {
        let mut s = Coordinator::default(); let ticket = s.begin().unwrap();
        assert_eq!(s.resolve(ticket, "null"), Outcome::Unavailable);
        assert!(s.notice); assert!(!s.expire(ticket)); assert!(s.begin().is_none());
    }
    #[test] fn only_current_single_permission_can_close() {
        let mut s = Coordinator::default(); let ticket = s.begin().unwrap();
        assert_eq!(s.resolve(ticket, "1"), Outcome::Allow);
        assert_eq!(s.resolve(ticket, "1"), Outcome::Ignore); assert!(!s.expire(ticket));
    }
    #[test] fn asynchronous_prompt_requires_current_final_response() {
        let mut s = Coordinator::default(); let ticket = s.begin().unwrap();
        assert_eq!(s.resolve(ticket, "3"), Outcome::Ignore);
        assert!(s.active(ticket)); assert!(s.prompting); assert!(s.begin().is_none());
        assert_eq!(s.resolve(ticket, "2"), Outcome::Cancelled);
        assert_eq!(s.resolve(ticket, "3"), Outcome::Ignore); assert!(!s.prompting);
        let next = s.begin().unwrap(); s.resolve(next, "3"); s.page_started();
        assert_eq!(s.resolve(next, "1"), Outcome::Ignore);
    }
    #[test] fn three_notice_languages_and_invalid_values() {
        for code in ["zh", "zh-CN", "en", "ja"] { assert!(!Language::parse(code).unwrap().unavailable().is_empty()); }
        for code in ["", "en-US", "javascript:alert(1)"] { assert!(Language::parse(code).is_none()); }
    }
}
