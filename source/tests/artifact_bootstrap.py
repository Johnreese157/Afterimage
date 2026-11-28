"""Direct unittest invocation gets the same owned TEMP as the full verifier."""
import atexit
import os
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from artifacts import workspace

_resources=workspace('python-unit-tests')
DIRECTORY=_resources.__enter__()


def close():
    # Preserve a nonzero process exit if cleanup fails during interpreter exit.
    try: _resources.__exit__(None,None,None)
    except BaseException as error:
        print('UNIT TEST RESOURCE CLEANUP FAILED: '+str(error),file=sys.stderr,flush=True)
        os._exit(1)


atexit.register(close)
