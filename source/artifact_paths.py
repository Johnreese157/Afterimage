"""Filesystem boundaries shared by artifact inspection and reclamation.

Never follow a symlink/junction, including in an ancestor of the cleanup root.
Only callers that have established ownership may call remove_tree().
"""
import os
from pathlib import Path
import stat
import time


def reparse(info):
    return stat.S_ISLNK(info.st_mode) or bool(getattr(info, 'st_file_attributes', 0) & 0x400)


def checked(root, target, *, allow_root=False):
    root, target = Path(os.path.abspath(root)), Path(os.path.abspath(target))
    if not target.is_relative_to(root) or (target == root and not allow_root):
        raise ValueError('Target is outside the permitted child boundary: ' + str(target))
    for item in [*reversed(target.parents), target]:
        if item.exists() or item.is_symlink():
            if reparse(item.lstat()):
                raise ValueError('Reparse point refused: ' + str(item))
    if target.resolve() != target or root.resolve() != root:
        raise ValueError('Resolved path differs from the checked absolute path')
    return target


def measure(root, target):
    target = checked(root, target)
    size = count = 0
    stack = [target]
    while stack:
        current = stack.pop()
        # Live browsers may remove cache directories after enumeration. Missing
        # entries contribute no bytes; access failures and links still fail closed.
        try:
            if reparse(current.lstat()):
                raise ValueError('Reparse point refused: ' + str(current))
            entries = os.scandir(current)
        except FileNotFoundError:
            continue
        with entries:
            for item in entries:
                try: info = item.stat(follow_symlinks=False)
                except FileNotFoundError: continue
                if reparse(info):
                    raise ValueError('Reparse point refused: ' + item.path)
                if stat.S_ISDIR(info.st_mode):
                    stack.append(Path(item.path))
                elif stat.S_ISREG(info.st_mode):
                    count += 1
                    size += info.st_size
                else:
                    raise ValueError('Non-regular entry refused: ' + item.path)
    return {'bytes': size, 'files': count}


def remove_tree(root, target):
    """Postorder deletion; each directory is rechecked immediately before use."""
    target = checked(root, target)
    def remove(current):
        if reparse(current.lstat()):
            raise ValueError('Reparse point refused: ' + str(current))
        with os.scandir(current) as entries:
            children = sorted([(Path(e.path), e.stat(follow_symlinks=False)) for e in entries],key=lambda pair:pair[0].name=='lease.json')
        if any(reparse(info) for _, info in children):
            raise ValueError('Reparse point refused under: ' + str(current))
        for child, info in children:
            try: current_info=child.lstat()
            except FileNotFoundError: continue
            if reparse(current_info):
                raise ValueError('Reparse point refused: ' + str(child))
            if stat.S_ISDIR(info.st_mode):
                remove(child)
            elif stat.S_ISREG(info.st_mode):
                for attempt in range(101):
                    try:
                        child.unlink();break
                    except FileNotFoundError: break
                    except PermissionError:
                        if attempt==100: raise
                        if reparse(child.lstat()): raise ValueError('Changed to a reparse point: '+str(child))
                        child.chmod(stat.S_IWRITE | stat.S_IREAD)
                        time.sleep(.1)
            else:
                raise ValueError('Non-regular entry refused: ' + str(child))
        if reparse(current.lstat()):
            raise ValueError('Reparse point refused: ' + str(current))
        current.rmdir()
    remove(target)
