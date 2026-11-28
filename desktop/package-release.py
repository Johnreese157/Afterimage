"""Gate and package Afterimage and its three reviewed distribution documents.

WebView2 is a target-machine prerequisite. Evidence stays outside the ZIP.
"""
import argparse
import json
import os
import re
from pathlib import Path
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'source'))
from artifact_evidence import preflight
from verification import collect, sha

# Retain all Phase II gates, then cover the subsequently added persistent
# settings, savedat, BGM and recovery fixes against the same release binary.
CERTIFICATES = (
    'native-close-busy', 'native-lifecycle', 'native-sections', 'native-display',
    'native-audio', 'native-transactions', 'native-files', 'edge-journey',
    'native-journey', 'native-preferences-matrix', 'native-resources',
    'native-savedat', 'native-music', 'native-settings-transaction',
    'native-review-fixes', 'native-single-instance', 'startup-window',
)
DOCUMENTS = ('README.txt', 'LICENSE.txt', 'THIRD_PARTY_NOTICES.txt')
PAYLOAD_NAMES = ('Afterimage.exe', *DOCUMENTS)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def certificate(file, hashes, native, count=None):
    report = json.loads(file.read_text(encoding='utf-8'))
    require(not any(report.get(key) for key in ('failure', 'error', 'errors')),
            f'Failed certificate: {file}')
    checks = report.get('checks', report.get('cases'))
    require(report.get('passed', True) and isinstance(checks, list) and checks,
            f'Empty or failed checks: {file}')
    require(all(not isinstance(c, dict) or c.get('passed', True) for c in checks),
            f'Failed check: {file}')
    if count is not None:
        require(len(checks) == count and all(c.get('passed') is True for c in checks),
                f'Incomplete operation checks: {file}')
    cleanup = report['cleanup']
    cleanups = cleanup if isinstance(cleanup, list) else [cleanup]
    require(cleanups, f'Missing cleanup/provenance: {file}')
    for item in cleanups:
        provenance = item['provenance']
        for key in ('main', 'optical') + (('exe',) if native else ()):
            require(provenance[key] == hashes[key], f'Stale {key}: {file}')
    return sha(file)


def write_payload(exe, output):
    """No source, user data, runtime installer or duplicate static assets."""
    payload = exe.read_bytes()
    documents = {name: (output / name).read_bytes() for name in DOCUMENTS}
    for name, data in documents.items():
        require(bool(data.decode('utf-8').strip()), f'Empty distribution document: {name}')
    entries = {'Afterimage.exe': payload, **documents}
    for name, data in entries.items():
        # Compiler path remapping is best-effort. Refuse a regression in the
        # actual public payload, including UTF-16 Windows metadata strings.
        for encoding in ('utf-8', 'utf-16le'):
            text = data.decode(encoding, errors='ignore')
            require(not re.search(r'(?i)[a-z]:[\\/]+Users[\\/]+[^\\/\s\x00]+', text),
                    f'Build-user path in public payload: {name}')
        require(b'-----BEGIN PRIVATE KEY-----' not in data and b'-----BEGIN OPENSSH PRIVATE KEY-----' not in data,
                f'Private-key marker in public payload: {name}')
    output.mkdir(parents=True, exist_ok=True)
    binary = output / 'Afterimage.exe'
    bundle = output / 'Afterimage-1.0.0-windows-x64.zip'
    binary_pending = binary.with_suffix('.exe.pending')
    zip_pending = bundle.with_suffix('.zip.pending')
    try:
        binary_pending.write_bytes(payload)
        with zipfile.ZipFile(zip_pending, 'w', compression=zipfile.ZIP_DEFLATED,
                             compresslevel=9) as archive:
            for name, data in entries.items():
                entry = zipfile.ZipInfo(name, (2026, 11, 20, 0, 0, 0))
                entry.compress_type = zipfile.ZIP_DEFLATED
                archive.writestr(entry, data)
        with zipfile.ZipFile(zip_pending) as archive:
            require(archive.namelist() == list(PAYLOAD_NAMES), 'Unexpected ZIP members')
            for name, data in entries.items():
                require(archive.read(name) == data, f'ZIP payload differs: {name}')
        require(exe.read_bytes() == payload, 'Release EXE changed while packaging')
        require(all((output / name).read_bytes() == data for name, data in documents.items()),
                'Distribution documents changed while packaging')
        os.replace(binary_pending, binary)
        os.replace(zip_pending, bundle)
    finally:
        binary_pending.unlink(missing_ok=True)
        zip_pending.unlink(missing_ok=True)
    return binary, bundle


def main():
    from package import check_optics
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--evidence', type=Path, required=True)
    parser.add_argument('--certificates', type=Path,
                        help='Existing hash-bound native certificates; defaults to --evidence.')
    parser.add_argument('--output', type=Path,
                        default=ROOT / 'desktop/deliverables/Afterimage-1.0.0-windows-x64')
    args = parser.parse_args()
    evidence, output = args.evidence.resolve(), args.output.resolve()
    proof = (args.certificates or evidence).resolve()
    preflight(ROOT / 'desktop/deliverables')
    preflight(ROOT / 'source/test-results')
    main_html = ROOT / 'source/release/FE-100-LAB-v1.0.0.html'
    exe = ROOT / 'desktop/target/release/afterimage-poc.exe'
    hashes = {'main': sha(main_html), 'optical': sha(ROOT / 'optics-lab/dist/OPTICS-LAB.html'),
              'exe': sha(exe)}
    regression = collect(ROOT / 'source', hashes['main'])
    require(len(regression) == 74 and all(r['status'] == 'passed' for r in regression.values()),
            'Incomplete current formal regression')
    check_optics(ROOT / 'source')
    certificates = {name: certificate(proof / (name + '.json'), hashes,
                                      name.startswith('native-') or name == 'startup-window') for name in CERTIFICATES}
    for kind in ('edge', 'native'):
        name = kind + '-main-operations'
        certificates['evidence/' + name] = certificate(
            proof / 'evidence' / (name + '.json'), hashes, kind == 'native', count=3)
    products = write_payload(exe, output)
    identity = {
        'product': 'Afterimage', 'version': '1.0.0', 'platform': 'windows-x64',
        'gitRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
        'hashes': hashes, 'certificates': certificates, 'certificateDirectory': str(proof), 'regressionGroups': len(regression),
        'products': [{'path': str(p), 'bytes': p.stat().st_size, 'sha256': sha(p)} for p in products],
        'zipFiles': list(PAYLOAD_NAMES), 'webview2': 'Required; preinstalled; not bundled',
        'savedat': '%LOCALAPPDATA%/AFTERIMAGE/savedat; generated on first launch',
        'documents': {name: sha(output / name) for name in DOCUMENTS},
        'signature': 'Unsigned', 'manualAcceptance': 'See RESULTS.md; not Steam certification',
    }
    (evidence / 'package-identity.json').write_text(json.dumps(identity, indent=2), encoding='utf-8')
    print(json.dumps(identity, indent=2))


if __name__ == '__main__':
    main()
