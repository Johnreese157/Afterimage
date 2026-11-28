"""Read-only Win32 first-visibility observer for the isolated startup test."""
import ctypes as c
from ctypes import wintypes as w
import json
from pathlib import Path
import sys
import time

target, output = Path(sys.argv[1]).resolve(), Path(sys.argv[2])
config = json.loads((Path(__file__).resolve().parents[1] / 'src-tauri/tauri.conf.json').read_text(encoding='utf-8'))
expected_title = next(window['title'] for window in config['app']['windows'] if window['label'] == 'main')
u, k = c.WinDLL('user32', use_last_error=True), c.WinDLL('kernel32', use_last_error=True)
u.SetThreadDpiAwarenessContext.argtypes = [w.HANDLE]
u.SetThreadDpiAwarenessContext(w.HANDLE(-4))
k.OpenProcess.argtypes = [w.DWORD, w.BOOL, w.DWORD]
k.OpenProcess.restype = w.HANDLE
k.QueryFullProcessImageNameW.argtypes = [w.HANDLE, w.DWORD, w.LPWSTR, c.POINTER(w.DWORD)]
k.CloseHandle.argtypes = [w.HANDLE]
u.GetAncestor.argtypes = [w.HWND, w.UINT]
u.GetAncestor.restype = w.HWND
u.GetWindowThreadProcessId.argtypes = [w.HWND, c.POINTER(w.DWORD)]
u.GetWindowTextW.argtypes = [w.HWND, w.LPWSTR, c.c_int]
for name in ('IsWindowVisible', 'IsZoomed', 'IsIconic'):
    getattr(u, name).argtypes = [w.HWND]
for name in ('GetWindowRect', 'GetClientRect'):
    getattr(u, name).argtypes = [w.HWND, c.POINTER(w.RECT)]
u.MonitorFromWindow.argtypes = [w.HWND, w.DWORD]
u.MonitorFromWindow.restype = w.HANDLE
class Monitor(c.Structure):
    _fields_ = [('size', w.DWORD), ('monitor', w.RECT), ('work', w.RECT), ('flags', w.DWORD)]
u.GetMonitorInfoW.argtypes = [w.HANDLE, c.POINTER(Monitor)]
event_callback = c.WINFUNCTYPE(None, w.HANDLE, w.DWORD, w.HWND, w.LONG, w.LONG, w.DWORD, w.DWORD)
enum_callback = c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
u.SetWinEventHook.argtypes = [w.DWORD, w.DWORD, w.HMODULE, event_callback, w.DWORD, w.DWORD, w.DWORD]
u.SetWinEventHook.restype = w.HANDLE
u.UnhookWinEvent.argtypes = [w.HANDLE]
u.EnumWindows.argtypes = [enum_callback, w.LPARAM]
start = time.monotonic()
states, last, errors = [], {}, []

def rect(value):
    return [value.left, value.top, value.right, value.bottom]

def observe(hwnd, event):
    if not hwnd or u.GetAncestor(hwnd, 2) != hwnd:
        return
    title = c.create_unicode_buffer(1024)
    u.GetWindowTextW(hwnd, title, len(title))
    # Windows creates zero-client-area IME helper windows in this process too.
    # Observe the product window, not those OS-owned input helpers.
    if title.value != expected_title:
        return
    pid = w.DWORD()
    u.GetWindowThreadProcessId(hwnd, c.byref(pid))
    process = k.OpenProcess(0x1000, False, pid.value)
    if not process:
        return
    try:
        text, size = c.create_unicode_buffer(32768), w.DWORD(32768)
        if not k.QueryFullProcessImageNameW(process, 0, text, c.byref(size)) or Path(text.value) != target:
            return
    finally:
        k.CloseHandle(process)
    outer, client, monitor = w.RECT(), w.RECT(), Monitor()
    monitor.size = c.sizeof(monitor)
    u.GetWindowRect(hwnd, c.byref(outer))
    u.GetClientRect(hwnd, c.byref(client))
    u.GetMonitorInfoW(u.MonitorFromWindow(hwnd, 2), c.byref(monitor))
    state = dict(pid=pid.value, hwnd=hwnd, title=title.value, visible=bool(u.IsWindowVisible(hwnd)),
                 maximized=bool(u.IsZoomed(hwnd)), minimized=bool(u.IsIconic(hwnd)),
                 outer=rect(outer), client=rect(client), monitor=rect(monitor.monitor), work=rect(monitor.work))
    if last.get(hwnd) != state or event == 0x8002:
        last[hwnd] = state
        states.append(dict(state, event=event, ms=round((time.monotonic()-start)*1000, 2)))

@event_callback
def on_event(hook, event, hwnd, object_id, child_id, thread, timestamp):
    if object_id == 0 and child_id == 0:
        try:
            observe(hwnd, event)
        except Exception as error:
            errors.append(repr(error))

@enum_callback
def on_window(hwnd, param):
    try:
        observe(hwnd, 'sample')
    except Exception as error:
        errors.append(repr(error))
    return True

hook = u.SetWinEventHook(0x8002, 0x800B, None, on_event, 0, 0, 0)
if not hook:
    raise c.WinError(c.get_last_error())
output.with_suffix('.ready').write_text('ready', encoding='utf-8')
try:
    message = w.MSG()
    while time.monotonic()-start < 45 and not output.with_suffix('.stop').exists():
        while u.PeekMessageW(c.byref(message), None, 0, 0, 1):
            u.TranslateMessage(c.byref(message))
            u.DispatchMessageW(c.byref(message))
        u.EnumWindows(on_window, 0)
        time.sleep(.005)
finally:
    u.UnhookWinEvent(hook)
    output.write_text(json.dumps(dict(states=states, errors=errors), indent=2), encoding='utf-8')
