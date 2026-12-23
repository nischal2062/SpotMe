#!/usr/bin/env python3
"""Record declared dependency licenses; does not establish legal compatibility.

Run with backend/.venv/bin/python after installing both dependency trees.
The Python section describes this environment, not a reproducible lockfile.
"""
from datetime import datetime, timezone
from importlib.metadata import distributions
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
lock = json.loads((root / 'mobile/package-lock.json').read_text())
npm = []
for path, entry in lock['packages'].items():
    if not path:
        continue
    npm.append({
        'name': entry.get('name') or path.rsplit('node_modules/', 1)[-1],
        'version': entry['version'],
        'license': entry.get('license', 'REVIEW_REQUIRED'),
        'lock_path': path,
    })
python = []
for dist in distributions():
    meta = dist.metadata
    license_name = meta.get('License-Expression') or meta.get('License') or ''
    if not license_name or '\n' in license_name or len(license_name) > 160:
        license_name = '; '.join(value.removeprefix('License :: ') for value in meta.get_all('Classifier', []) if value.startswith('License :: ')) or 'REVIEW_REQUIRED'
    python.append({'name': meta['Name'], 'version': dist.version, 'license': license_name})
result = {
    'generated_utc': datetime.now(timezone.utc).isoformat(),
    'scope': 'npm lockfile (including optional/build tools) and installed backend environment. Metadata only; preserve upstream notices when distributing dependencies.',
    'npm': sorted(npm, key=lambda row: (row['name'], row['lock_path'])),
    'python': sorted(python, key=lambda row: row['name'].lower()),
}
(root / 'licenses/dependencies.json').write_text(json.dumps(result, indent=2) + '\n')
print(f'Recorded {len(npm)} npm entries and {len(python)} Python distributions.')
for ecosystem in ('npm', 'python'):
    for row in result[ecosystem]:
        if row['license'] == 'REVIEW_REQUIRED':
            print(f'Review license metadata: {ecosystem} {row["name"]} {row["version"]}')
