# Dependency security update — 2026-12-22

The 17 remaining npm audit warnings are resolved. A fresh registry audit reports
**0 vulnerabilities**, including low-severity findings, and a clean install from
the project lockfile also reports zero. No advisories are hidden or excluded.
This is a snapshot of npm's advisory database, not a guarantee against unknown
issues or a security assessment of the entire product.

In plain terms: SpotMe's libraries bring their own helper libraries. Four older
helpers caused the warnings, and npm counted several parents as affected too.
The update replaces those helpers and one closely related engine. Expo remains
58.0.26, React Native 0.88.1, and react-native-svg 15.16.0.

| Package | Before | Tested version | Purpose |
| --- | --- | --- | --- |
| css-select | 5.2.2 | 7.0.0 | Selects shapes when processing SVG styles |
| css-what | 6.2.2 | 8.1.0 | Reads SVG/CSS selector expressions |
| domutils | 3.2.2 | 4.1.2 | Traverses the tree used by SVG selectors |
| minimatch | 10.2.6 | 11.0.22 | Applies Expo fingerprint file/ignore patterns |
| plist | 3.1.1 | 5.2.2 | Reads/writes Apple property lists through simple-plist/Xcode |

## Why overrides are needed

The upstream SVG and Expo/Xcode package ranges still request the older helpers.
Root-level npm `overrides` in `mobile/package.json` select the tested patched
releases until those parents support them directly. Pins are scoped to the
relevant dependency parents and use exact versions for reproducible installs.
These cross-major overrides require compatibility checks; an empty audit alone
does not prove they work.

`css-select` is upgraded together with its parser/tree helpers. Version 7 supplies
the default adapter expected by domutils 4 and still supports the custom adapter
used by native SVG. Retaining engine 5 with only newer helper packages would break
its default tree adapter. The dependency tests exercise both tree interfaces.

`plist` 5 is ESM, which the supported modern Node runtimes can load from the
CommonJS simple-plist wrapper. Its XML parser returns Uint8Array for binary data,
where version 3 returned Buffer. Xcode's simple-plist call here reads a model-name
string; SpotMe's Expo configuration uses ordinary strings, arrays, booleans, and
dictionaries. Tests verify those values round-trip unchanged and binary bytes
remain intact in XML and binary files. Code later added to consume plist binary
values should use `Buffer.from(value)` if it needs Buffer-specific methods.

Upstream references: [npm overrides](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides),
[css-select 7 release notes](https://github.com/fb55/css-select/releases/tag/v7.0.0),
[domutils security update](https://github.com/fb55/domutils/releases/tag/v4.1.0),
[plist patched release](https://github.com/TooTallNate/plist.js/releases/tag/plist%405.0.1).

## Validation and future updates

Tests ran on Node 24.24.0 using a temporary runtime; the computer's installed Node
23 was not changed. Node 23 is outside this project's supported engine range.
`mobile/.nvmrc` selects Node 24 for a version manager. Use a supported Node runtime
for installs, builds, and ongoing work.

From `mobile/`:

```bash
npm ci --ignore-scripts
npm test
npm run typecheck
npm run audit:security
npx expo config --type introspect --json
npx expo export --platform all
```

The clean install, all 9 frontend tests, TypeScript, Expo config introspection,
and web/iOS/Android exports passed. All 34 backend tests also passed. The browser
demo completed sign-in → join instant activity → match → plan/meetup map, and the
mobile-size Match view rendered correctly. Decorative SVG icons omit a native-only
accessibility prop on web to prevent a React DOM warning; native accessibility
behavior is retained. These are browser and bundle checks, not signed builds or
physical iPhone/Android verification.

After an upstream dependency update, review whether each override is still
needed. Remove a pin only after the new dependency tree remains patched and the
checks above pass. Refresh `licenses/dependencies.json` with
`backend/.venv/bin/python scripts/dependency_inventory.py` from the root, and run
`python3 scripts/check_publication.py` before publishing. The publication checker
does not replace `npm audit`.
