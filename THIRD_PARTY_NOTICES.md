# Third-party materials

These notices apply independently of any license later chosen for SpotMe's own
code. No project-wide open-source license has been selected. The npm package is
marked `private` and `UNLICENSED`; this does not replace or restrict third-party
licenses, or grant rights in third-party names or marks.

## Photographs

| Bundled file | Creator and original source | License |
| --- | --- | --- |
| `mobile/assets/nepal-trail.jpg` | [Josep M. Gracia, Trail toward Machhapuchchhre Base Camp, Nepal, 2016](https://commons.wikimedia.org/wiki/File:ABC_-_Trail_toward_Machhapuchchhre_Base_Camp,_Nepal,_2016.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `mobile/assets/nepal-forest.jpg` | [Adheeshbikram, Forest of Annapurna conservation area](https://commons.wikimedia.org/wiki/File:Forest_of_Annapurna_conservation_area.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

These are photographs, not AI-generated images. SpotMe resized and JPEG-compressed
them and applies cover cropping and interface overlays. The photographs and
adaptations retain CC BY-SA 4.0. Preserve attribution, license links, and change
notices when redistributing. No additional restrictions are imposed on these
materials. See [asset details](mobile/assets/ATTRIBUTION.md) and the
[full license](licenses/CC-BY-SA-4.0.txt). The app includes Credits on the sign-in
screen and under Profile. No photographer endorsement is implied.

## Font

Manrope: Copyright 2018 The Manrope Project Authors
(https://github.com/googlefonts/manrope). The five unmodified TTF files were
distributed by `@expo-google-fonts/manrope` 0.4.3 and are licensed under the
[SIL Open Font License 1.1](mobile/assets/fonts/OFL.txt).
The full notice/license is also bundled as `mobile/assets/fonts/OFL.json` and
readable in the app's Credits. Keep the license with redistributed font files.

## Maps and university references

The browser map requests OpenStreetMap standard tiles and visibly links
“© OpenStreetMap contributors” to the [copyright and ODbL information](https://www.openstreetmap.org/copyright).
Tile service access also follows the [OSMF tile usage policy](https://operations.osmfoundation.org/policies/tiles/).
The code requests only visible tiles and uses normal browser caching; do not add
offline bulk downloads. Select a suitable provider before scaling public traffic.
If `EXPO_PUBLIC_CAMPUS_TILE_URL` changes, review that provider's terms and update
the on-map attribution too; the variable alone does not grant permission.

Native maps use `react-native-maps` and the platform map provider. Preserve native
provider attribution and satisfy the provider's SDK/key requirements for release.
The official USM/Concept3D map opens externally. Its map artwork, university seal,
and logos are not bundled or embedded in this repository. University and place
names identify the campus and meetup locations; this is an independent student
project, with no claimed affiliation or endorsement. Coordinates are approximate
meetup landmarks, not a copy of the official map artwork.

## Interface and documentation

The activity/navigation outlines are implemented directly in `mobile/src/Symbol.tsx`.
No Strava assets, source code, screenshots, or logos are bundled. The supplied
inspiration screenshots are outside the publication candidates. Similar product
ideas and a white/orange palette are not a license to copy another app's assets.
The two `docs/spotme-*.jpg` files are earlier SpotMe demo screenshots with fictional
profiles. Their provenance is recorded in `licenses/assets.json`.

## Dependencies and distribution

Dependencies are declared in `mobile/package-lock.json` and
`backend/requirements.txt`; their installed source/binaries are ignored by Git.
[Dependency inventory](licenses/dependencies.json) records declared license
metadata, versions, and scope. Regenerate it after dependency updates with
`backend/.venv/bin/python scripts/dependency_inventory.py`.
It is not a substitute for the dependencies' full license texts or a legal
compatibility determination.

Most dependency metadata is permissive, but some is MPL-2.0 and the Python
`psycopg` packages declare LGPL-3.0-only. Publishing this repository does not
redistribute the ignored installed packages. When distributing an app, container,
installer, or dependency source, retain upstream copyright/license notices and
review applicable source/relinking obligations, including bundled native libraries.
Build a release-specific third-party notice bundle from the exact artifacts shipped.
These source-publication checks do not certify store or binary distribution.
