"""Recoverable publication of a generated file set (no changes until prepared).

Each replacement is atomic; the set is not a filesystem transaction. A durable
journal restores the previous set after exceptions or at the next build start.
The OS lock is released even after process death. Never use a PID as ownership.
"""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import shutil
from artifact_paths import checked, remove_tree


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.exists() else None


def durable(path, data):
    with path.open('wb') as stream:
        stream.write(data)
        stream.flush()
        os.fsync(stream.fileno())


class Publication:
    def __init__(self, root):
        self.root = root.resolve()
        self.home = checked(self.root, self.root/'source/.build-publication')
        self.home.mkdir(parents=True, exist_ok=True)
        self.work = checked(self.home, self.home/'pending')

    def recover(self):
        if not self.work.exists():
            return
        checked(self.home, self.work)
        journal = checked(self.work, self.work/'journal.json')
        if journal.exists():
            rows = json.loads(journal.read_text(encoding='utf-8'))
            # Validate the entire recovery before changing even one destination.
            for row in rows:
                target = checked(self.root, self.root/row['path'])
                backup = checked(self.work, self.work/row['backup'])
                if digest(target) not in (row['old'], row['new']):
                    raise RuntimeError('Publication recovery conflict: '+str(target))
                if row['old'] is not None and digest(backup) != row['old']:
                    raise RuntimeError('Publication recovery backup damaged: '+str(backup))
            for row in reversed(rows):
                target = checked(self.root, self.root/row['path'])
                if digest(target) == row['old']:
                    continue
                if row['old'] is None:
                    target.unlink(missing_ok=True)
                else:
                    temp = checked(self.work, self.work/'restore')
                    shutil.copyfile(self.work/row['backup'], temp)
                    os.replace(temp, target)
        remove_tree(self.home, self.work)

    def stage(self, name, data):
        self.work.mkdir(exist_ok=True)
        path = checked(self.work, self.work/name)
        path.parent.mkdir(parents=True, exist_ok=True)
        durable(path, data)
        return path

    def publish(self, outputs):
        rows = []
        for index, (destination, data) in enumerate(outputs.items()):
            target = checked(self.root, destination)
            if target.exists() and target.read_bytes() == data:
                continue
            old = digest(target)
            backup = f'backup/{index}'
            if old is not None:
                self.stage(backup, target.read_bytes())
            candidate = self.stage(f'new/{index}', data)
            rows.append(dict(path=target.relative_to(self.root).as_posix(),
                             backup=backup, old=old, new=digest(candidate),
                             candidate=candidate.relative_to(self.work).as_posix()))
        self.stage('journal.json', json.dumps(rows).encode())
        try:
            for row in rows:
                target = checked(self.root, self.root/row['path'])
                if digest(target) != row['old']:
                    raise RuntimeError('Publication input changed: '+str(target))
                target.parent.mkdir(parents=True, exist_ok=True)
                os.replace(self.work/row['candidate'], target)
            for row in rows:
                if digest(self.root/row['path']) != row['new']:
                    raise RuntimeError('Publication verification failed: '+row['path'])
        except BaseException:
            self.recover()
            raise
        # Removing the journal commits the set. A crash before this rolls back.
        (self.work/'journal.json').unlink()


@contextmanager
def publication(root):
    task = Publication(root)
    lock_path = checked(task.home, task.home/'lock')
    with lock_path.open('a+b') as lock:
        lock.seek(0)
        if not lock.read(1):
            lock.write(b'0');lock.flush()
        lock.seek(0)
        if os.name == 'nt':
            import msvcrt
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        try:
            task.recover()
            yield task
        finally:
            # A failed recovery retains its journal and backups for inspection.
            if task.work.exists() and not (task.work/'journal.json').exists():
                remove_tree(task.home, task.work)
            lock.seek(0)
            if os.name == 'nt':
                msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(lock, fcntl.LOCK_UN)
