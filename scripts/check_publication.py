#!/usr/bin/env python3
"""Check Git publication candidates locally. Findings never include secret values.

This is a focused guard, not a full secret scanner or legal certification.
It checks both index blobs and working files, without changing Git state.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
MEDIA = {'.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.ttf', '.otf', '.woff', '.woff2', '.mp4', '.pdf'}
PATTERNS = {
    'private key': re.compile(r'-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----'),
    'GitHub token': re.compile(r'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})\b'),
    'AWS access key': re.compile(r'\b(?:AKIA|ASIA)[A-Z0-9]{16}\b'),
    'Slack token': re.compile(r'\bxox[baprs]-[A-Za-z0-9-]{20,}\b'),
    'Stripe live key': re.compile(r'\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b'),
    'Google API key': re.compile(r'\bAIza[A-Za-z0-9_-]{30,}\b'),
    'OpenAI key': re.compile(r'\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{40,}\b'),
    'credential in URL': re.compile(r'\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|https?)://[^\s/:@]+:[^\s/@]{3,}@', re.I),
}
ASSIGNMENT = re.compile(
    r'''["']?\b[A-Z0-9_]*(?:API_KEY|PASSWORD|CLIENT_SECRET|ACCESS_TOKEN|AUTH_TOKEN|SMTP_PASSWORD)[A-Z0-9_]*["']?[ \t]*(?::[ \t]*str[ \t]*)?[:=][ \t]*["']([^"'\n]{8,})["']''', re.I)
ENV_ASSIGNMENT = re.compile(
    r'^[ \t]*(?:export[ \t]+)?[A-Z0-9_]*(?:PASSWORD|TOKEN|SECRET|API_KEY)[A-Z0-9_]*[ \t]*=[ \t]*([^\s#]+)', re.M)
PLACEHOLDERS = {'', 'changeme', 'change-me', 'your-password', 'your-api-key', 'example', 'placeholder', 'test-password', 'test-token', 'not-a-real-secret'}


def git(*args: str) -> bytes:
    return subprocess.check_output(['git', '-C', str(ROOT), *args], stderr=subprocess.DEVNULL)


def forbidden_path(name: str) -> bool:
    path = Path(name)
    parts = path.parts
    base = path.name.lower()
    return (
        any(part in {'.git', '.venv', 'node_modules', '.expo', '__pycache__', 'uploads', 'dist', 'build'} for part in parts)
        or (base.startswith('.env') and base != '.env.example')
        or path.suffix.lower() in {'.pem', '.key', '.p12', '.pfx', '.jks', '.keystore', '.sql', '.log'}
        or bool(re.search(r'\.(?:db|sqlite3?)(?:-(?:wal|shm|journal))?$', base))
        or base in {'credentials.json', 'id_rsa', 'id_ed25519', '.npmrc', '.pypirc', '.netrc'}
        or base.startswith(('codex-clipboard-', 'service-account'))
        or '-firebase-adminsdk-' in base
    )


def secret_findings(data: bytes) -> list[tuple[int, str]]:
    if b'\0' in data:
        return []
    text = data.decode('utf-8', errors='replace')
    found = []
    for label, pattern in PATTERNS.items():
        for match in pattern.finditer(text):
            found.append((text.count('\n', 0, match.start()) + 1, label))
    for pattern in (ASSIGNMENT, ENV_ASSIGNMENT):
        for match in pattern.finditer(text):
            value = match.group(1).strip('"\'')
            if value.lower() not in PLACEHOLDERS and not value.startswith(('<', '${')):
                found.append((text.count('\n', 0, match.start()) + 1, 'literal credential assignment'))
    return sorted(set(found))


def main() -> int:
    paths = set(git('ls-files', '--cached', '--others', '--exclude-standard', '-z').decode().split('\0')) - {''}
    manifest = json.loads((ROOT / 'licenses/assets.json').read_text())
    assets = {entry['path']: entry for entry in manifest['assets']}
    problems = []

    def inspect(name: str, data: bytes, label: str):
        if forbidden_path(name):
            problems.append(f'{label}: private/runtime file must not be published')
        if len(data) > 10 * 1024 * 1024:
            problems.append(f'{label}: file exceeds 10 MiB; review before publishing')
        for line, kind in secret_findings(data):
            problems.append(f'{label}:{line}: possible {kind}')
        if Path(name).suffix.lower() in MEDIA:
            entry = assets.get(name)
            if not entry or any(not entry.get(key) for key in ('source', 'license', 'provenance', 'sha256')):
                problems.append(f'{label}: missing asset provenance/license entry')
            elif hashlib.sha256(data).hexdigest() != entry['sha256']:
                problems.append(f'{label}: asset changed; review its provenance and checksum')

    for name in sorted(paths):
        path = ROOT / name
        if path.is_symlink():
            problems.append(f'{name}: symlink requires manual review')
        elif path.is_file():
            inspect(name, path.read_bytes(), name)
    staged = git('ls-files', '--stage', '-z').decode().split('\0')
    for record in filter(None, staged):
        meta, name = record.split('\t', 1)
        mode, oid, stage = meta.split()
        if mode in {'120000', '160000'}:
            problems.append(f'index:{name}: symlink/submodule requires manual review')
        else:
            inspect(name, git('cat-file', 'blob', oid), f'index:{name}')
    license_json = json.loads((ROOT / 'mobile/assets/fonts/OFL.json').read_text())['text']
    if license_json != (ROOT / 'mobile/assets/fonts/OFL.txt').read_text():
        problems.append('Bundled font license differs from OFL.txt')
    for required in ('THIRD_PARTY_NOTICES.md', 'licenses/CC-BY-SA-4.0.txt', 'mobile/assets/ATTRIBUTION.md', 'mobile/assets/fonts/OFL.txt'):
        if required not in paths:
            problems.append(f'{required}: required notice is missing from Git candidates')
    commits = int(git('rev-list', '--all', '--count'))
    print(f'Checked {len(paths)} publication candidates and index blobs. Local commits: {commits}.')
    if commits:
        print('Commit contents were not scanned. Scan history with a dedicated secret scanner before publication.')
    if problems:
        print('\n'.join(sorted(set(problems))))
        return 1
    print('PASS: no findings in these checks. Not a guarantee of legal clearance or absence of secrets.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
