# SpotMe

SpotMe helps students at the University of Southern Mississippi find someone to
exercise with. Pick an activity, a place, and a time. Match with someone who wants
to do the same thing.

The goal is to meet new people through activities like running, walking, lifting,
and yoga. Students can match now or plan an activity at least three hours ahead.

**Status:** Working local prototype. The browser version works on computers and
phones. Native iOS and Android bundles build, but testing on physical devices is
still needed. The app is not publicly hosted yet.

## What you can do

- **Match now:** Pick an activity, meetup spot, and duration. Search for up to
  15 minutes or join an open activity.
- **Plan ahead:** Choose a start time at least three hours away and within the
  next seven days. Searches close three hours before the activity starts.
- **See your plans:** View upcoming activities on a calendar. Your next activity
  also appears on the main screen.
- **Meet on campus:** Share a meetup pin with your match. Spots include the Payne
  Center, Thad Cochran Center, and outdoor residence hall entrances.
- **Walk or run:** Meet at the USM Gateway on Longleaf Trace.
- **Meet new people:** See incoming and outgoing requests. Full profiles and
  optional social links unlock after both people check in to a shared activity
  once it has started.
- **Track your activity:** Log your minutes, distance, and effort after checking in.
  See your streak and promises kept.
- **Start a conversation:** Use icebreaker questions. They shuffle every
  30 seconds while the card is active. You can pause or shuffle them yourself.
- **Set a reminder:** Add a planned activity to your phone calendar. Save the
  event in your calendar to enable its alert.

## How it works

The frontend is the part you see and tap. It uses React Native, Expo, and
TypeScript. React Native Web lets the same project run in a browser.

The backend handles sign-in, matching, profiles, and plans. It uses Python and
FastAPI. The frontend sends requests to the backend and displays the results.

The database stores profiles, availability, requests, activities, and check-ins.
The local demo uses SQLite. SQLModel defines the database tables. PostgreSQL is
planned, but it has not been tested yet.

### Matching

Instant matching looks for students who chose the same activity, location, and
start time. It gives priority to people you have not worked out with before.
Experience and goals help rank candidates. Major and class year have a small
effect. They do not stop students from matching.

The People screen also has weekly recommendations. Those compare schedule
overlap, goals, experience, activity preferences, major, and class year. Schedule
and goals matter most.

The app checks for matching updates every five seconds while the Match screen is
open. It does not send background match notifications yet.

## Run it on your computer

You need Python 3, Node 24, and npm. Start from the SpotMe project folder.
Use two Terminal tabs: one for the backend and one for the frontend.

In the first tab:

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --reload
```

Create the Python environment and install its packages once. Reinstall packages
when requirements change. The server creates a local SQLite database on startup.

In the second tab, start from the SpotMe folder again:

```bash
cd mobile
npm ci
npm run web
```

Open [http://localhost:8081](http://localhost:8081) and select **Try demo**.
The demo uses fictional students. It keeps demo accounts separate from real
accounts.

Keep both Terminal tabs running. Press **Control-C** in each tab to stop them.
When starting the app again, run the server and frontend commands. You do not need
to reinstall packages each time.

You can explore the backend at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).
That page lets you try API requests.

## Open it on your phone

On a Mac, run this from the SpotMe folder after installing the packages:

```bash
bash start-phone.sh --web
```

The script starts the backend on port 8001 and the browser preview on port 8082.
It also sets the backend address your phone needs.

Connect your phone and Mac to the same Wi-Fi. Open the printed link in Safari or
Chrome, then select **Try demo**. Keep the Mac awake and the Terminal running.
This is a mobile browser preview. It does not install a native app.

To try the native Expo version, run `bash start-phone.sh` and scan its QR code
with a compatible Expo Go version. Native maps and notifications still need
device testing.

## Sign-in and privacy

SpotMe accepts email addresses from the configured campus domain, currently
`usm.edu`. It uses an email code. It never asks for a university password.

In the default development setup, no email is sent. The API returns a development
code for local testing. Real email delivery needs an SMTP provider and production
configuration. See the [email setup guide](docs/EMAIL_SETUP.md).

Verifying an email proves access to that mailbox. It does not prove that someone
is currently enrolled. Student-only access would need an approved university
sign-in integration and an enrollment check.

Full profiles and social links stay locked until both people check in to a shared
activity once it has started. The backend enforces this rule.

Map pins show a landmark the student chose to share. They do not track live GPS.
Activity logs are private. Health totals come from manual entries; Apple Health
and Android Health Connect are not connected.

Streaks count consecutive days with a daily or workout check-in. Rest days count.
Promises kept count unique workout check-ins. Check-ins are self-reported.

## Project folders

| Folder or file | What it does |
| --- | --- |
| `backend/app/main.py` | Handles API requests and access rules |
| `backend/app/models.py` | Defines database tables |
| `backend/app/spot.py` | Handles instant and planned matches |
| `backend/app/matching.py` | Scores weekly recommendations |
| `backend/tests/` | Tests backend behavior |
| `mobile/App.tsx` | Connects the screens and navigation |
| `mobile/src/` | Contains screens, shared controls, maps, and API calls |
| `mobile/tests/` | Tests scheduling and dependency compatibility |
| `scripts/` | Checks publication files and records dependency licenses |

## Run the checks

From `backend/`:

```bash
.venv/bin/python -m pytest -q
```

From `mobile/`, using Node 24:

```bash
npm test
npm run typecheck
npm run audit:security
```

From the project root, before committing or pushing:

```bash
python3 scripts/check_publication.py
```

The last verified run passed 34 backend tests and 9 frontend tests. The npm audit
reported zero vulnerabilities on December 22, 2026. Audits can change as new issues
are reported. See the [dependency update notes](docs/DEPENDENCY_UPDATES.md).

The publication check looks for common secrets, private files, and missing media
credits. It is a useful check, but it cannot guarantee security or legal clearance.
The backend tests use a separate database.

## What still needs work

- Test native iPhone and Android builds on physical devices.
- Set up PostgreSQL and database migrations.
- Configure real email delivery and stronger production rate limits.
- Add blocking, reporting, account deletion, and activity cancellation.
- Add background notifications for matches.
- Deploy the backend and frontend with HTTPS.

## Photos, fonts, and licenses

The interface uses a white and orange theme, Manrope, and custom outline icons.
The Nepal photos are real photographs with credits and CC BY-SA 4.0 licenses.
Manrope uses the SIL Open Font License. Credits are available in the app.

The web map uses OpenStreetMap with visible attribution. The official university
map opens as an external link. This is an independent student project.

See [third-party notices](THIRD_PARTY_NOTICES.md) for sources and licenses, and
the [publication review](docs/PUBLICATION_AUDIT.md) for the audit scope.

No open-source license has been selected for SpotMe's own code. Third-party files
keep their own licenses. Local environment files, databases, and signing keys
are excluded from Git. Never force-add them.
