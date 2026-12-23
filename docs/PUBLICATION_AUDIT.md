# Source publication review — 2026-12-22

The reviewed local source is prepared for a GitHub source upload with the
changes below. No unlicensed bundled media was identified in this review.
This is not a legal clearance, a comprehensive security audit, or approval for
a public deployment or app-store release. No GitHub account was accessed and
nothing was committed or pushed.

## Copyright and asset findings

- The two Nepal photographs' Wikimedia Commons pages identify the creators and
  CC BY-SA 4.0 licenses. Attribution now includes source links, license links,
  and modification notices in the app and repository. Photo adaptations retain
  that license. The complete CC license is in `licenses/CC-BY-SA-4.0.txt`.
- The five Manrope font files are unmodified, with the original copyright and
  SIL OFL 1.1 text retained. The license is bundled and readable in Credits.
- Removed the official university map iframe because reuse permission had not
  been established. The official map now opens externally; its artwork and
  university logo are not copied into SpotMe. The separate OSM web map keeps
  visible attribution and a link to its copyright/license information.
- Reviewed bundled media and the two earlier SpotMe demo screenshots. Reference
  screenshots supplied in chat are outside the repository candidates. No Strava
  source, imagery, or branding was identified in bundled assets. The custom
  vector icon implementation was produced during SpotMe development.
- `licenses/assets.json` records the reviewed files, provenance, licensing, and
  SHA-256 fingerprints. `licenses/dependencies.json` records license metadata
  for 566 npm lockfile entries and 36 installed Python distributions. This is
  metadata inventory, not a complete binary-distribution notice bundle.
- No open-source license was chosen for SpotMe's own code. `UNLICENSED` in the
  private npm package avoids implying an unapproved license grant. Third-party
  materials keep their separate license terms. A public GitHub repository still
  permits viewing and forking under GitHub's terms.

Sources: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/),
[Manrope/OFL](../mobile/assets/fonts/OFL.txt),
[OFL guidance](https://openfontlicense.org/ofl-faq/),
[OpenStreetMap copyright](https://www.openstreetmap.org/copyright),
[GitHub licensing](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).
See [Third-party notices](../THIRD_PARTY_NOTICES.md) for photo source pages and
service terms. This review does not verify every contributor's ownership chain
or establish rights in the SpotMe name or third-party trademarks.

## Git and sensitive files

At review time Git had **zero commits and no staged files**. There was no local
commit history to scrub. The check includes untracked, non-ignored files and
tracked index blobs, so cleaning a working file cannot hide a secret already
staged. It reports locations and finding types without printing secret values.

The local publication guard passed after the fixes. No common credential
patterns, embedded database passwords, private keys, or disallowed private/runtime
files were identified in publication candidates. `.gitignore` now excludes dotenv
variants, SQLite sidecars, signing keys, credentials, installed dependencies,
build output, logs, and reference clipboard screenshots. `.env.example` templates
remain publishable. Local databases and actual environment files remain local.

This guard uses focused patterns, not a dedicated full-history secret scanner.
It does not inspect ignored local files, remote repositories, branches unavailable
locally, arbitrary encoded secrets, or every kind of private personal information.
Once history exists, use a dedicated history scan as well. A leaked live credential
must be revoked/rotated; merely deleting its file is insufficient. GitHub's
[sensitive-data guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
explains recovery. No live credential leak was identified here.

## Dependency security findings

The initial `npm audit` reported 20 advisories: 1 critical, 13 high, 5 moderate,
and 1 low. Applied `npm audit fix --ignore-scripts`, without `--force`. Compatible
updates include `cross-spawn` 7.1.2, `terser` 5.51.4, `node-forge` 1.4.5, Expo
58.0.26, and React Native 0.88.1. The lockfile is updated.

The initial compatible update left 17 advisories through `css-what`, `domutils`,
`minimatch`, and `plist`. Targeted, tested overrides now resolve those findings:
`css-select` 7.0.0 with `css-what` 8.1.0 and `domutils` 4.1.2, `minimatch` 11.0.22,
and `plist` 5.2.2. Expo, React Native, and react-native-svg were not downgraded.
The final fresh `npm audit` and clean install report **zero vulnerabilities at
all severities**. See [dependency update notes](DEPENDENCY_UPDATES.md) for scope,
compatibility considerations, and repeatable checks. No audit exclusions or
severity suppression were used. Python dependencies have not had a vulnerability
advisory scan in this review.

The installed Node 23.11.0 is outside the dependencies' supported engine range.
`mobile/.nvmrc` specifies Node 24, and package engines record the supported range.
The targeted updates were tested using a temporary Node 24.24.0 runtime. No
system Node installation was changed. Recheck the audit when dependencies or
advisories change; results are a snapshot, not a lasting security guarantee.

## Verification

- Publication guard and its 4 tests passed, including synthetic credential
  detection, private-file rejection, and staged-content/redacted-output checks.
- All 34 backend tests and 9 frontend tests passed, including 4 dependency
  compatibility checks for selectors, custom SVG trees, build-file selection,
  and Apple configuration round trips.
- TypeScript check passed.
- Expo production exports completed for web, iOS, and Android after dependency
  updates. These are bundle builds, not signed store builds or phone testing.
- Opened Profile → Credits in the running browser demo and verified both photo
  notices and the expandable full Manrope license.
- After the targeted updates, verified demo sign-in, instant matching, the
  resulting planned activity, and both meetup markers in the browser. Checked
  the Match screen at a 390 × 844 viewport. Demo data used an isolated temporary
  database. Native physical-device testing remains pending.
- Confirmed dotenv variants, the local database/sidecars, node_modules, Expo
  metadata, and reference clipboard screenshots are ignored by Git.

Before your next commit or push, from the project root:

```bash
python3 scripts/check_publication.py
```

Review the filenames you stage and rerun after changes. Use `npm ci` from
`mobile/` with supported Node to reproduce the reviewed dependency tree, and
rerun `npm audit` for current advisories. Keep private environment settings out
of screenshots and repository files.

## Release scope still outstanding

Source upload and distributing a product are different reviews. Before shipping
a signed app, container, or installer, assemble notices for the exact dependencies
included, preserve map-provider attribution, and review MPL/LGPL and native-library
obligations. `psycopg`/`psycopg-binary` declare LGPL-3.0-only; some other dependencies
declare MPL-2.0. Installed packages are currently ignored and not part of this
source upload. Review CC BY-SA photo distribution with any release packaging
restrictions, or replace photos with suitable independently licensed alternatives.
See [Third-party notices](../THIRD_PARTY_NOTICES.md).
