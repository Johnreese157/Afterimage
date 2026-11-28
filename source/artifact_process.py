"""Owned process identity and Windows kill-on-close jobs. No image-name kills."""
import ctypes
from ctypes import wintypes as W
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

if os.name == 'nt':
    K = ctypes.WinDLL('kernel32', use_last_error=True)
    for name, args, result in [
        ('OpenProcess',[W.DWORD,W.BOOL,W.DWORD],W.HANDLE),
        ('CloseHandle',[W.HANDLE],W.BOOL),
        ('GetProcessTimes',[W.HANDLE,*([ctypes.POINTER(W.FILETIME)]*4)],W.BOOL),
        ('GetExitCodeProcess',[W.HANDLE,ctypes.POINTER(W.DWORD)],W.BOOL),
        ('QueryFullProcessImageNameW',[W.HANDLE,W.DWORD,W.LPWSTR,ctypes.POINTER(W.DWORD)],W.BOOL),
        ('CreateJobObjectW',[ctypes.c_void_p,W.LPCWSTR],W.HANDLE),
        ('SetInformationJobObject',[W.HANDLE,ctypes.c_int,ctypes.c_void_p,W.DWORD],W.BOOL),
        ('AssignProcessToJobObject',[W.HANDLE,W.HANDLE],W.BOOL),
        ('TerminateJobObject',[W.HANDLE,W.UINT],W.BOOL),
        ('QueryInformationJobObject',[W.HANDLE,ctypes.c_int,ctypes.c_void_p,W.DWORD,ctypes.c_void_p],W.BOOL),
        ('GetCurrentProcess',[],W.HANDLE),
        ('DuplicateHandle',[W.HANDLE,W.HANDLE,W.HANDLE,ctypes.POINTER(W.HANDLE),W.DWORD,W.BOOL,W.DWORD],W.BOOL),
    ]:
        f=getattr(K,name);f.argtypes=args;f.restype=result
    class Limits(ctypes.Structure):
        _fields_=[('perProcess',ctypes.c_int64),('perJob',ctypes.c_int64),('flags',W.DWORD),
                  ('minSet',ctypes.c_size_t),('maxSet',ctypes.c_size_t),('active',W.DWORD),
                  ('affinity',ctypes.c_size_t),('priority',W.DWORD),('scheduling',W.DWORD)]
    class IO(ctypes.Structure):
        _fields_=[(x,ctypes.c_uint64) for x in ['readOps','writeOps','otherOps','readBytes','writeBytes','otherBytes']]
    class Extended(ctypes.Structure):
        _fields_=[('basic',Limits),('io',IO),('processMemory',ctypes.c_size_t),('jobMemory',ctypes.c_size_t),
                  ('peakProcess',ctypes.c_size_t),('peakJob',ctypes.c_size_t)]
    class Accounting(ctypes.Structure):
        _fields_=[('times',ctypes.c_int64*4),('pageFaults',W.DWORD),('total',W.DWORD),('active',W.DWORD),('terminated',W.DWORD)]


def terminate_job(handle):
    if not K.TerminateJobObject(handle,1): raise ctypes.WinError(ctypes.get_last_error())
    deadline=time.monotonic()+15
    while True:
        info=Accounting()
        if not K.QueryInformationJobObject(handle,1,ctypes.byref(info),ctypes.sizeof(info),None):
            raise ctypes.WinError(ctypes.get_last_error())
        if not info.active: return
        if time.monotonic()>deadline: raise RuntimeError('Owned job still has live processes')
        time.sleep(.05)


def _identity(pid, handle):
    code=W.DWORD()
    if not K.GetExitCodeProcess(handle,ctypes.byref(code)): raise ctypes.WinError(ctypes.get_last_error())
    if code.value!=259: return None
    times=[W.FILETIME() for _ in range(4)]
    if not K.GetProcessTimes(handle,*(ctypes.byref(t) for t in times)):
        raise ctypes.WinError(ctypes.get_last_error())
    size=W.DWORD(32768);name=ctypes.create_unicode_buffer(size.value)
    if not K.QueryFullProcessImageNameW(handle,0,name,ctypes.byref(size)):
        raise ctypes.WinError(ctypes.get_last_error())
    return {'pid':int(pid),'started':str((times[0].dwHighDateTime<<32)|times[0].dwLowDateTime),'image':name.value.casefold()}


def identity(pid):
    if os.name == 'nt':
        handle=K.OpenProcess(0x1000,False,int(pid))
        if not handle:
            error=ctypes.get_last_error()
            if error==87: return None
            raise ctypes.WinError(error)
        try: return _identity(pid,handle)
        finally: K.CloseHandle(handle)
    try:
        fields=Path(f'/proc/{pid}/stat').read_text().rsplit(')',1)[1].split()
        return {'pid':int(pid),'started':fields[19],'image':str(Path(f'/proc/{pid}/exe').resolve())}
    except FileNotFoundError: return None


def alive(expected):
    return bool(expected) and identity(expected['pid'])==expected


class Job:
    def __init__(self, pid):
        self.handle=None;self.pid=pid
        if os.name != 'nt': return
        job=K.CreateJobObjectW(None,None)
        if not job: raise ctypes.WinError(ctypes.get_last_error())
        try:
            settings=Extended();settings.basic.flags=0x2000  # KILL_ON_JOB_CLOSE
            if not K.SetInformationJobObject(job,9,ctypes.byref(settings),ctypes.sizeof(settings)):
                raise ctypes.WinError(ctypes.get_last_error())
            process=K.OpenProcess(0x100|0x1|0x1000,False,pid)
            if not process: raise ctypes.WinError(ctypes.get_last_error())
            try:
                if not K.AssignProcessToJobObject(job,process): raise ctypes.WinError(ctypes.get_last_error())
            finally: K.CloseHandle(process)
            self.handle=job
        except BaseException:
            K.CloseHandle(job);raise

    def transfer(self, owner):
        """A Node owner holds the job until cleanup or OS process death.

        This is one kernel handle, not a daemon or a background service.
        """
        if os.name != 'nt': return None
        remote=K.OpenProcess(0x40|0x1000,False,owner['pid'])
        if not remote: raise ctypes.WinError(ctypes.get_last_error())
        try:
            if _identity(owner['pid'],remote)!=owner: raise RuntimeError('Owner identity changed')
            handle=W.HANDLE()
            if not K.DuplicateHandle(K.GetCurrentProcess(),self.handle,remote,ctypes.byref(handle),0,False,2):
                raise ctypes.WinError(ctypes.get_last_error())
            return int(handle.value)
        finally: K.CloseHandle(remote)

    def close(self):
        if self.handle:
            K.CloseHandle(self.handle);self.handle=None


def close_remote_job(owner, value):
    if os.name != 'nt' or not value: return
    remote=K.OpenProcess(0x40|0x1000,False,owner['pid'])
    if not remote:
        if ctypes.get_last_error()==87: return
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        if _identity(owner['pid'],remote)!=owner: return
        local=W.HANDLE()
        if not K.DuplicateHandle(remote,W.HANDLE(value),K.GetCurrentProcess(),ctypes.byref(local),0,False,3):
            raise ctypes.WinError(ctypes.get_last_error())
        try: terminate_job(local)
        finally: K.CloseHandle(local)
    finally: K.CloseHandle(remote)


def run_owned(command, *, cwd, timeout=None, **kwargs):
    """Timeout/cancellation kills only this subprocess job, including its browsers."""
    check=kwargs.pop('check',False)
    if kwargs.pop('capture_output',False): kwargs.update(stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    # CREATE_NO_WINDOW must not swallow diagnostics when handles are omitted.
    if kwargs.get('stdout') is None: kwargs['stdout']=sys.stdout
    if kwargs.get('stderr') is None: kwargs['stderr']=sys.stderr
    flags={'creationflags':subprocess.CREATE_NO_WINDOW|4} if os.name=='nt' else {'start_new_session':True}
    child=subprocess.Popen(command,cwd=cwd,**flags,**kwargs)
    job=None
    try:
        job=Job(child.pid)
        resume(child)
        stdout,stderr=child.communicate(timeout=timeout)
        if check and child.returncode: raise subprocess.CalledProcessError(child.returncode,command,stdout,stderr)
        return subprocess.CompletedProcess(command,child.returncode,stdout,stderr)
    finally:
        if job:
            try:
                if os.name=='nt': terminate_job(job.handle)
            finally: job.close()
        if child.poll() is None:
            if os.name=='nt': child.kill()
            else: os.killpg(child.pid,signal.SIGKILL)
        child.wait()


def resume(child):
    if os.name=='nt':
        call=ctypes.WinDLL('ntdll').NtResumeProcess
        call.argtypes=[W.HANDLE];call.restype=ctypes.c_long
        status=call(int(child._handle))
        if status: raise OSError('NtResumeProcess failed: '+str(status))
