"""Build HTML or the native host; packaging remains a separate explicit step."""
import argparse, hashlib, importlib.util, json, os, pathlib, shutil, subprocess, sys
from icon import generate

ROOT = pathlib.Path(__file__).resolve().parents[1]
DESKTOP = ROOT / 'desktop'


def release_environment(env):
    """Keep source-location diagnostics without exposing the build user's paths.

    Encoded flags preserve spaces in Windows paths and retain caller flags.
    More specific mappings come last, as required by rustc.
    """
    result = dict(env)
    encoded = result.get('CARGO_ENCODED_RUSTFLAGS')
    flags = [f for f in encoded.split('\x1f') if f] if encoded is not None else result.get('RUSTFLAGS', '').split()
    for source, target in ((pathlib.Path.home(), '/build-user'), (ROOT, '/afterimage'),
                           (pathlib.Path(result['CARGO_HOME']).resolve(), '/cargo')):
        for spelling in dict.fromkeys((str(source), source.as_posix())):
            flags.append('--remap-path-prefix=' + spelling + '=' + target)
    result['CARGO_ENCODED_RUSTFLAGS'] = '\x1f'.join(flags)
    return result


def require_current_optics():
    """Reuse output only when the existing builder reproduces its exact bytes."""
    spec = importlib.util.spec_from_file_location('afterimage_optics_builder', ROOT / 'optics-lab/tools/build.py')
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    output = ROOT / 'optics-lab/dist/OPTICS-LAB.html'
    if not output.is_file() or output.read_bytes() != builder.render():
        raise ValueError('Optical HTML is missing or stale. Run with --frontend all first.')


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--html-only', action='store_true', help='Build HTML without Cargo, icons or native output.')
    mode.add_argument('--release', action='store_true', help='Explicit L3/Release-specific native build; does not package.')
    parser.add_argument('--frontend', choices=('all', 'main'), default='all',
                        help='all: build both HTMLs; main: reuse byte-verified current Optical HTML.')
    parser.add_argument('--offline', action='store_true', help='Pass --offline to Cargo for native builds.')
    args = parser.parse_args(argv)
    if not args.html_only and shutil.disk_usage(ROOT).free < 12 * 1024**3:
        raise SystemExit('At least 12 GiB free space is required for the native build.')
    if args.frontend == 'all':
        subprocess.run([sys.executable, 'tools/build.py'], cwd=ROOT / 'optics-lab', check=True)
    else:
        require_current_optics()
    subprocess.run([sys.executable, 'build.py', '--sync-entry'], cwd=ROOT / 'source', check=True)
    if args.html_only:
        return
    generate()
    env = dict(os.environ, CARGO_HOME=os.environ.get('AFTERIMAGE_CARGO_HOME', str(DESKTOP / '.cargo-home')),
               CARGO_TARGET_DIR=str(DESKTOP / 'target'))
    if args.release:
        env = release_environment(env)
    command = ['cargo', 'build', '--locked', '--manifest-path', str(DESKTOP / 'src-tauri/Cargo.toml')]
    if args.release:
        command.append('--release')
    if args.offline:
        command.append('--offline')
    subprocess.run(command, cwd=DESKTOP, env=env, check=True)
    profile = 'release' if args.release else 'debug'
    exe = DESKTOP / 'target' / profile / 'afterimage-poc.exe'
    result = {'profile': profile, 'file': str(exe), 'bytes': exe.stat().st_size}
    if args.release:
        result['sha256'] = hashlib.sha256(exe.read_bytes()).hexdigest()
    print(json.dumps(result))


if __name__ == '__main__':
    main()
