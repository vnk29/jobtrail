# JobTrail - Job Application Tracker

[![CI](https://github.com/vnk29/jobtrail/actions/workflows/ci.yml/badge.svg)](https://github.com/vnk29/jobtrail/actions/workflows/ci.yml)

JobTrail is a full-stack MERN application for keeping track of job applications.

**The problem:** when you apply to many companies at once, it is easy to lose track of where you applied, what stage each application is at, and when you promised to follow up. Spreadsheets get messy and don't remind you of anything.

**The solution:** each user gets a private pipeline (Wishlist → Applied → Interviewing → Offer / Rejected) shown as a list or a drag-and-drop Kanban board. Follow-up dates generate reminders, every status change is recorded in a timeline, and the data can be exported to CSV at any time.

![Dashboard](docs/screenshots/dashboard.jpg)

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [REST API](#rest-api)
- [Setup and installation](#setup-and-installation)
- [Running the application](#running-the-application)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Engineering decisions](#engineering-decisions)
- [Bugs found and fixed](#bugs-found-and-fixed)
- [Known limitations](#known-limitations)
- [AI development experience (Code0)](#ai-development-experience-code0)

## Features

**Accounts and security**
- Register and log in with email and password. Passwords are hashed with bcrypt; sessions use signed JWTs.
- Every user sees only their own data. Requests for another user's records return 404, so ids are not revealed.
- Login and register are rate-limited (20 attempts per 15 minutes per IP) against password guessing.
- Security headers (Helmet), CORS restricted to the client origin, request size limit, and protection against NoSQL operator injection and mass assignment.
- An expired or invalid session logs the user out automatically.

**Tracking applications**
- Create, view, edit and delete applications: company, role, status, location, salary/stipend, job posting URL, date applied, follow-up date and notes.
- **List view** with search (company, role, location), status filter, 6 sort orders and pagination.
- **Board view** (Kanban): drag cards between status columns. Keyboard users can change the status with the dropdown on each card.
- **Status history:** every status change is timestamped and shown as a timeline in the edit form.
- **Follow-up reminders:** a reminder strip shows overdue follow-ups and those due in the next 7 days. Cards show badges such as "Follow up tomorrow" or "Follow-up overdue by 2 days".
- **Dashboard statistics:** count per status (click to filter) and a response rate (share of sent applications that reached an interview or offer).
- **CSV export** of the current filtered list, safe to open in Excel (UTF-8 BOM, escaping, formula-injection protection).

**User experience**
- Instant client-side validation, plus server-side validation whose errors appear next to the matching field.
- Optimistic status updates (the card moves immediately and is rolled back if the server fails).
- Confirmation dialog before deleting, toast notifications, and empty, loading and error states with a retry button.
- Accessible dialogs (focus trap, Escape to close, focus restored), labelled form fields with `aria-invalid` / `aria-describedby` errors, and a responsive layout down to mobile width.

## Tech stack

| Layer | Technologies |
|-------|--------------|
| Frontend | React 19, Vite 8, plain CSS |
| Backend | Node.js 22, Express 5, express-validator, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit |
| Database | MongoDB with Mongoose 9 |
| Testing | Vitest, Supertest, mongodb-memory-server, React Testing Library, jsdom |
| Tooling | ESLint, GitHub Actions CI, concurrently |

## Architecture

```
            Browser (React SPA)
                   │  fetch /api/...  (Authorization: Bearer <JWT>)
                   ▼
┌──────────────────────── Express API ────────────────────────┐
│ helmet → cors → json body (100 kb) → routes                 │
│                                                              │
│ /api/auth          rate limit → validators → authController  │
│ /api/applications  requireAuth → validators → controller     │
│                                                │             │
│ errors ───────────► central errorHandler ◄──────┘            │
└───────────────────────────────┬──────────────────────────────┘
                                ▼
                     MongoDB (users, applications)
```

```
jobtrail/
├── .github/workflows/ci.yml     Lint, test and build on every push
├── package.json                 Root scripts: dev, test, lint, build, start
├── client/                      React frontend
│   └── src/
│       ├── api/                 client.js (fetch wrapper, token, errors), auth.js, applications.js
│       ├── context/             AuthProvider + useAuth: session state
│       ├── hooks/               useApplications (data loading), useDebounce
│       ├── pages/               AuthPage (login/register), Dashboard
│       ├── components/          StatsBar, FollowUpPanel, Toolbar, ApplicationList, BoardView,
│       │                        ApplicationCard, ApplicationForm, FormField, Modal, ConfirmDialog,
│       │                        Pagination, Toast
│       ├── utils/               dates.js, applicationForm.js (validation, payload mapping)
│       └── test/                Test setup and an in-memory fake of the API
└── server/                      Express REST API
    ├── src/
    │   ├── server.js            Loads config, connects to MongoDB, starts HTTP, graceful shutdown
    │   ├── app.js               Builds the Express app (also used directly by the tests)
    │   ├── config/              env.js (validated config), db.js (Mongoose connection)
    │   ├── models/              User (hashed password), Application (indexes, status history)
    │   ├── validators/          express-validator rules for each endpoint
    │   ├── middleware/          auth (JWT), validate, errorHandler
    │   ├── controllers/         authController, applicationController
    │   ├── routes/              authRoutes, applicationRoutes
    │   └── utils/               ApiError, asyncHandler, token, csv
    ├── tests/                   API integration tests (in-memory MongoDB)
    └── seed.js                  Demo account and sample data
```

**Request flow:** `route → (requireAuth) → validation rules → validate middleware → controller → Mongoose model → MongoDB`. Controllers only receive fields that passed validation (`matchedData`). Any error, including rejected promises (via `asyncHandler`), reaches one central `errorHandler`, which returns a consistent `{ "error": { "message", "details?" } }` body with the right status code.

**Data model**

| User | Application |
|------|-------------|
| `name`, `email` (unique, lowercase), `password` (bcrypt hash, never returned) | `user` (owner), `company`, `role`, `status`, `location`, `jobUrl`, `salary`, `appliedDate`, `followUpDate`, `notes`, `statusHistory[] {status, changedAt}`, timestamps |

Indexes: `{ user, status, appliedDate }` for the list queries and `{ user, followUpDate }` for reminders.

## REST API

All `/api/applications` endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Description | Success |
|--------|----------|-------------|---------|
| GET | `/api/health` | API and database status | 200 / 503 |
| POST | `/api/auth/register` | `{ name, email, password }` → `{ user, token }` | 201 |
| POST | `/api/auth/login` | `{ email, password }` → `{ user, token }` | 200 |
| GET | `/api/auth/me` | Current user | 200 |
| GET | `/api/applications` | List. Query: `status`, `search`, `sort`, `page`, `limit` (1-100) | 200 |
| POST | `/api/applications` | Create (`company` and `role` required) | 201 |
| GET | `/api/applications/stats` | Counts by status, response rate, overdue and upcoming follow-ups | 200 |
| GET | `/api/applications/export` | CSV download. Accepts the same filters as the list | 200 |
| GET | `/api/applications/:id` | Get one | 200 |
| PATCH | `/api/applications/:id` | Partial update. Send `null` / `""` to clear optional fields | 200 |
| DELETE | `/api/applications/:id` | Delete | 204 |

`sort` accepts `appliedDate`, `company`, `createdAt`, `updatedAt` and `followUpDate`, each with an optional `-` prefix for descending order.

**Error responses** always have the same shape:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "jobUrl", "message": "Job URL must be a valid http(s) URL" }]
  }
}
```

| Status | When |
|--------|------|
| 400 | Validation failed, malformed JSON, invalid id or query parameter |
| 401 | Missing, invalid or expired token; wrong email or password |
| 404 | Unknown route, or the record doesn't exist or belongs to another user |
| 409 | Email already registered |
| 413 | Request body larger than 100 kb |
| 429 | Too many login or register attempts |

## Setup and installation

**Prerequisites:** Node.js 20 or later, and MongoDB (local MongoDB Community Server, Docker, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/vnk29/jobtrail.git
cd jobtrail
npm run install:all          # installs root, server and client dependencies
cp server/.env.example server/.env
```

Then edit `server/.env`:

| Variable | Example | Purpose |
|----------|---------|---------|
| `PORT` | `5000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/jobtrail` | MongoDB connection string |
| `JWT_SECRET` | *(long random string)* | Signs login tokens. Required; must be 32+ characters in production |
| `JWT_EXPIRES_IN` | `7d` | Session length |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

No MongoDB installed? With Docker: `docker run -d -p 27017:27017 --name mongo mongo:8`

## Running the application

**Development** (API on port 5000 with auto-restart, React on port 5173 with hot reload):

```bash
npm run seed     # optional: creates a demo account with sample data
npm run dev
```

Open http://localhost:5173 and either create an account or log in with the demo account: **demo@jobtrail.dev / demo1234**.

**Production build** (Express serves the built React app and the API from one port):

```bash
npm run prod     # builds the client, then starts the server with NODE_ENV=production
```

Open http://localhost:5000.

## Testing

```bash
npm test         # all tests (API, then web)
npm run lint     # ESLint for both packages
```

**139 automated tests.** GitHub Actions runs lint, tests and the production build on every push.

**API: 88 integration tests** (`server/tests`). They run against a real MongoDB started in memory, so no setup is needed, and they check the database directly after writes, not only the HTTP response.
- **Auth:** registration, password hashing, duplicate emails (case-insensitive), password rules (including the 72-byte limit bcrypt enforces, tested with multi-byte characters and the exact boundary), login, identical errors for wrong email and wrong password, missing, malformed, forged and expired tokens, deleted users, rate limiting, NoSQL injection attempts.
- **Applications:** create with defaults and trimming; 12 invalid-input cases (bad status, `javascript:` URLs, negative or boolean salary, oversized text, wrong types); mass assignment; malformed JSON; 413 for large bodies.
- **Queries:** status filter, search across fields, combined filters, regex characters treated as text, pagination including past the last page, sort orders, invalid query parameters.
- **Updates and deletes:** partial updates, status history (not recorded for non-status edits), clearing optional fields, blanking required fields, delete, 404s.
- **Data isolation:** one user can't list, read, update, delete, export or count another user's data.
- **Stats and export:** counts, response rate, overdue and upcoming follow-ups (closed applications excluded), CSV headers, filters, escaping and formula injection.
- **App:** health check, JSON 404s, security headers, CORS policy, config validation.

**Web: 51 tests** (`client/src/**/*.test.*`), using React Testing Library against an in-memory fake API:
- Login, register and logout, session restore, and automatic logout on 401.
- Form validation, payloads, pre-filling, clearing fields, and server errors mapped to fields.
- Dashboard: list, empty state, filtering, add, delete with confirm and cancel, Escape to close, rollback of failed optimistic updates, board view.
- Kanban drag-and-drop, the stats bar filter toggle, the fetch wrapper (tokens, errors, network failure, non-JSON errors, 204) and date helpers.

**Manual end-to-end testing** in the browser covered every workflow against the real API and database: registration (including duplicate email), login with wrong and correct passwords, tampered tokens, create, edit, delete with confirm and cancel, inline and drag-and-drop status changes, follow-up reminders, the status timeline, search, filters, sorting, pagination (including deleting the last item on a page), CSV export, logout and the production build.

## Screenshots

| Login | Dashboard (list view) |
|-------|-----------------------|
| ![Login](docs/screenshots/login.jpg) | ![Dashboard](docs/screenshots/dashboard.jpg) |

| Kanban board | Edit form with status history |
|--------------|-------------------------------|
| ![Board](docs/screenshots/board.jpg) | ![Edit form](docs/screenshots/edit-form.jpg) |

## Engineering decisions

- **`createApp(config)` without side effects.** The Express app is built separately from `server.js`, so tests can create one against an in-memory database (and with a tighter rate limit) without opening ports.
- **Fail fast on configuration.** Missing `MONGODB_URI` or `JWT_SECRET`, or a short secret in production, stops startup with a clear message instead of failing on the first request.
- **Whitelisting input.** Controllers use express-validator's `matchedData()`, so unknown fields such as `user`, `isAdmin` or `statusHistory` can never be written. Fields are type-checked, so `{ "$gt": "" }` style objects are rejected.
- **Ownership in every query.** Applications are always queried with `{ _id, user }` rather than loaded first and checked afterwards, so a missing ownership check can't leak data.
- **Status history in a model hook.** A `pre('save')` hook appends to `statusHistory` whenever `status` changes, so the timeline is correct no matter which endpoint changed it. Updates use `doc.set()` + `save()` (not `findByIdAndUpdate`) so the hook and validators run.
- **Stable pagination.** Every sort adds `_id` as a tie-breaker, so items with equal dates never repeat or disappear between pages.
- **Dates are calendar days.** Date inputs are stored as UTC midnight and always displayed in UTC, so a date never shifts by a day for users in other time zones.
- **No stale responses.** The data hook ignores responses for an outdated query, so a slow response to an old search can't overwrite newer results. The page number is derived from the current filters, so changing a filter always returns to page 1 without an extra render.

## Bugs found and fixed

1. **Optional fields could not be cleared.** A `null` salary or empty URL was dropped by the validator, so `PATCH { "salary": null }` returned "No valid fields to update". Fixed by accepting `null` / `""` explicitly, with regression tests.
2. **Editing from a reminder would erase data.** The follow-up reminders only carry a summary (company, role, date). Opening the edit form from one and saving would have sent empty location, notes and salary. The dashboard now loads the full record before opening the form.
3. **Field errors were read out as part of the label.** Error text inside `<label>` made screen readers announce "Company * Company is required". Fields now use a `FormField` component that links the error with `aria-describedby`.
4. **Jest could not connect to MongoDB.** With MongoDB driver v7, connections inside Jest's sandbox failed with `Missing required sub-document 'driver'`, while the same code worked in plain Node. The test runner was switched to Vitest.
5. **CSV formula injection.** A company or note starting with `=`, `+`, `-` or `@` would run as a formula in Excel. Such cells are now prefixed with `'`.
6. **Regex injection in search.** User input is escaped before being used in a MongoDB `$regex`, so `.*` is treated as text.
7. **Passwords longer than 72 bytes were silently truncated.** bcrypt only uses the first 72 *bytes*, but the validator limited 72 *characters*, so long passwords with accented or non-English characters were cut off and two different passwords could match the same hash. The rule now counts bytes, with tests for 100-byte, 72-byte and 73-byte passwords.
8. **Route order.** `/stats` and `/export` are registered before `/:id`, otherwise "stats" would be validated as an id.
9. **Toast timer reset.** The toast's close callback was recreated on every render, restarting its timer during data reloads. It is now a stable callback.

## Known limitations

- **Token storage:** the JWT is kept in `localStorage`, which is simple but readable by any script on the page if an XSS bug existed. React escapes output and, in production, the Content Security Policy blocks inline scripts, but an httpOnly cookie with CSRF protection would be stronger.
- **No password reset or email verification.**
- **Board limit:** the board shows up to 100 applications (the API's maximum page size). Beyond that it says so and suggests search or the list view.
- **Search** uses a case-insensitive regex, which can't use an index. Fine for personal-scale data; a MongoDB text index would be needed at large scale.
- **Rate limiting** is stored in memory, so it resets on restart and is per-instance; multiple servers would need a shared store such as Redis.
- **Follow-up "today"** is based on UTC on the server, so overdue counts can differ by a few hours from the user's local midnight.

## AI development experience (Code0)

I used the **Code0** VS Code extension (Code-Zero agent, OpenRouter provider, free "Auto" model) on this repository for three kinds of work: understanding existing code, reviewing/fixing code, and planning a new feature. I treated its output as a suggestion to be checked, not as an answer: every claim was compared with the real files, and every code change was run through the linter, the full test suite and, where relevant, a test that shows the problem really existed.

Two honest observations about the experience:
- The free model was **inconsistent**. A broad request ("review these two files") gave a poor result, while a narrow, specific request gave a useful one. Being precise about the question made the biggest difference.
- Its output needed review every time. Its answers to tasks 1 and 2 contained mistakes that I found by checking (listed below).
- I reached the daily limit of the free OpenRouter plan, so I documented what I actually did (two completed tasks and one plan) rather than padding the list.

### Tasks where I used Code0

**1. Understanding the request flow of `PATCH /api/applications/:id`**
- **What I asked:** "Explain how a request to PATCH /api/applications/:id flows through the server code."
- **How it helped:** Code0 read the routes, middleware, validators, controller and model and produced a step-by-step walkthrough. It correctly identified the order (router → JWT auth → validation → controller → Mongoose → MongoDB), the ownership check in `findOwned`, and the `pre('save')` hook that records status history.
- **What I verified myself:** I opened each file it referred to and compared. Most of it was right, but I found mistakes: it said the `validate` middleware lives in `validators/applicationValidator.js`, but that file only holds the rules, and `validate` is in `middleware/validate.js`; it said saving "preserves timestamps", but `timestamps: true` means `updatedAt` is updated on every save; and it left out the global middleware in `app.js` (Helmet, CORS, the 100 kb JSON body limit) and how thrown errors reach the central `errorHandler` through `asyncHandler`.
- **Outcome:** I understood the full request lifecycle, and learned to check an AI's file and line references against the code instead of trusting them.

**2. Reviewing and fixing the password validation**
- **What I asked:** First, a general review of `applicationValidator.js` and `authValidator.js` for missing validation or security issues. Then, because that was not useful, a focused question: bcrypt only uses the first 72 *bytes* of a password, but the validator limits 72 *characters*. Is that a bug, and can it be fixed?
- **How it helped:** The general review opened only one of the two files and reported a meaningless "finding" (comparing a field with itself), which it itself called unnecessary. On the focused question, Code0 confirmed the problem, changed the rule to count bytes with `Buffer.byteLength`, and added tests.
- **What I verified myself:** I reproduced the bug independently first: a 100-byte and a different 92-byte password with the same first 72 bytes matched the same bcrypt hash. I then ran the linter and the full test suite on Code0's change. Its first version failed lint (an unused variable) and its tests would have passed even without the fix, so I sent it back with those points. For the second version I put the old validator back and confirmed the new tests fail against it and pass with the fix.
- **Outcome:** Password length is now validated in bytes. Three new tests cover a 100-byte multi-byte password (rejected), exactly 72 bytes (accepted) and 73 bytes (rejected). All 88 API tests and lint pass, and the CI run is green. The change is listed as bug #7 above.

**3. Planning a new feature: application priority (planned, not yet built)**
- **What I asked:** Plan an optional `priority` field for applications.
- **How it helped:** Code0 searched the repository, found no existing priority code, and inspected the model, validators, controller, form and card components before writing a plan. It proposed a `low | medium | high` field defaulting to `medium`, editable in the form, shown as a badge on cards and included in the CSV export, with server and client tests. It also noticed a real risk: existing records saved before the change have no `priority`, so the UI must treat a missing value as `medium`.
- **What I verified myself:** I confirmed that the files the plan names exist and that no priority code is in the repository yet. The plan follows the project's existing pattern (shared enums in `constants.js`, validation mirrored on the client).
- **Outcome:** The plan is approved as a design, but the implementation had not been run when I hit the free-plan limit, so **the feature is not part of this version**. It is listed under "Planned improvements" below.

## Planned improvements

- Add the `priority` field (low / medium / high) described in Code0 task 3, with filtering by priority.
- Email or push reminders for follow-ups (today they are shown inside the app).
- Refresh tokens and a password-reset flow.
- End-to-end browser tests (for example Playwright) on top of the current API and component tests.
