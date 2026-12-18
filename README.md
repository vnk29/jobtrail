# JobTrail - Job Application Tracker

JobTrail is a small full-stack MERN application for tracking job applications. When you are applying to many companies at once, it is easy to lose track of where you applied, which stage each application is in, and what you need to follow up on. JobTrail keeps all of that in one place, with a live count of applications at each stage.

## Features

- **Create, view, edit and delete** job applications (company, role, status, location, salary/stipend, job posting URL, date applied, notes).
- **Pipeline stages:** Wishlist -> Applied -> Interviewing -> Offer / Rejected.
- **Status dashboard:** counts per stage that also act as one-click filters.
- **Inline status change** directly from the list, without opening the form.
- **Search** across company, role and location (debounced, case-insensitive).
- **Sorting** by date applied or company name, and **pagination**.
- **Validation on both sides:** instant client-side feedback, plus server-side validation whose field errors are shown next to the matching input.
- **Consistent error handling:** every API error has the shape `{ "error": { "message", "details?" } }`; the UI shows an error banner with a Retry button if the API is unreachable.

## Technologies

| Layer    | Tech |
|----------|------|
| Frontend | React 19, Vite, plain CSS |
| Backend  | Node.js, Express 5, express-validator, morgan, cors, dotenv |
| Database | MongoDB with Mongoose |
| Testing  | Vitest, Supertest, mongodb-memory-server |

## Architecture

```
jobtrail/
├── client/                    React frontend (Vite)
│   └── src/
│       ├── api/applications.js    fetch wrapper for the REST API
│       ├── hooks/                 useApplications (data loading), useDebounce
│       ├── components/            StatsBar, Toolbar, ApplicationList,
│       │                          ApplicationForm, Modal, Pagination
│       ├── constants.js           statuses, sort options, page size
│       └── App.jsx                page state and event handlers
└── server/                    Express REST API
    ├── src/
    │   ├── app.js                 builds the Express app (used by tests too)
    │   ├── server.js              connects to MongoDB and starts listening
    │   ├── config/db.js           Mongoose connection
    │   ├── models/                Application schema
    │   ├── validators/            express-validator rules per endpoint
    │   ├── middleware/            validate (rule results -> 400), errorHandler
    │   ├── controllers/           request handlers / business logic
    │   ├── routes/                URL -> validators -> controller
    │   └── utils/                 ApiError, asyncHandler
    ├── tests/                     API integration tests
    └── seed.js                    sample data
```

**Request flow:** `route -> validation rules -> validate middleware -> controller -> Mongoose model -> MongoDB`. Any thrown error (including rejected promises, via `asyncHandler`) ends up in the central `errorHandler`, which converts `ApiError`, Mongoose validation/cast errors and malformed JSON into proper 4xx responses.

In development the Vite dev server proxies `/api/*` to the Express server on port 5000, so the browser talks to a single origin.

### REST API

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/health` | API and database status |
| GET    | `/api/applications` | List. Query: `status`, `search`, `sort` (`-appliedDate`, `appliedDate`, `company`, `-company`, `createdAt`, `-createdAt`), `page`, `limit` (max 100) |
| GET    | `/api/applications/stats` | `{ total, byStatus: { wishlist, applied, ... } }` |
| GET    | `/api/applications/:id` | Get one |
| POST   | `/api/applications` | Create (`company` and `role` required) |
| PATCH  | `/api/applications/:id` | Partial update; send `salary: null` / `jobUrl: ""` to clear |
| DELETE | `/api/applications/:id` | Delete (204) |

Example error response:

```json
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "company", "message": "Company is required" }]
  }
}
```

## Setup and installation

**Prerequisites:** Node.js 20+ and a MongoDB instance (local MongoDB Community Server, Docker, or a free MongoDB Atlas cluster).

```bash
git clone <your-repo-url>
cd jobtrail

# Backend
cd server
npm install
cp .env.example .env      # then set MONGODB_URI if not using local MongoDB

# Frontend
cd ../client
npm install
```

`server/.env` variables:

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `5000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/jobtrail` | MongoDB connection string |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

Tip: to run MongoDB with Docker: `docker run -d -p 27017:27017 --name mongo mongo:8`

## Running the application

In two terminals:

```bash
# Terminal 1 - API
cd server
npm run seed     # optional: inserts 5 sample applications (clears existing data)
npm run dev      # http://localhost:5000

# Terminal 2 - frontend
cd client
npm run dev      # http://localhost:5173
```

Open http://localhost:5173.

### Running the tests

```bash
cd server
npm test
```

The tests start a throw-away in-memory MongoDB (downloaded automatically on the first run), so no database setup is needed. 24 integration tests cover:

- creating applications, defaults, and that unknown fields are ignored
- validation errors (missing fields, bad status, bad URL, negative salary, malformed JSON, malformed ids, bad query params)
- listing with status filter, search (including regex-special characters), sorting and pagination
- stats aggregation including zero counts
- get / partial update / clearing optional fields / delete, and 404s for missing records
- database state is checked directly after writes, not only the HTTP response

## Screenshots

| Dashboard with status counts | Form with validation error |
|-----------|-----------------|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Form](docs/screenshots/form.jpg) |

## Testing and debugging notes

Bugs found and fixed during development:

1. **Optional fields could not be cleared.** The salary rule used `optional({ values: 'null' })`, which skips `null`, so `express-validator`'s `matchedData()` dropped it and `PATCH { "salary": null }` returned "No valid fields to update". The job URL had the same problem with an empty string. Fixed by accepting `null` / `""` explicitly and added a regression test.
2. **Jest could not connect to MongoDB.** With MongoDB driver v7, connections made inside Jest's sandbox failed with `Missing required sub-document 'driver' in the client metadata document`, while the same code worked in plain Node. Switched the test runner to Vitest (same `describe/it/expect` API).
3. **Route order:** `/stats` is registered before `/:id`, otherwise "stats" would be validated as an id and return 400.
4. **Regex injection in search:** user search text is escaped before being used in a MongoDB `$regex`, so input like `.*` is treated literally (covered by a test).
5. **Mongoose deprecation:** replaced the deprecated `new: true` option with `returnDocument: 'after'`.

## Known limitations

- No authentication: all applications are shared by anyone who can reach the API. A real deployment would add users (e.g. JWT) and scope every query by user id.
- Search uses a case-insensitive regex, which cannot use an index; fine for personal-scale data, but a text index would be needed for large datasets.
- No frontend unit tests; the UI workflows were tested manually in the browser (create, validation errors, edit, inline status change, filter, search, delete).
- Dates are stored as UTC midnight, so they can display a day off in some time zones.
- `npm run seed` deletes all existing applications before inserting samples.

## AI development experience (Code0)

<!--
  Fill this in yourself, based on what you actually did with Code0 in VS Code.
  For each activity: what you asked Code0, how it helped, what you checked
  independently, and the final outcome.
-->

### How I used Code0

_TODO_

### Specific tasks

1. **Task:** _TODO_
   - **How Code0 helped:**
   - **What I verified independently:**
   - **Outcome:**
2. **Task:** _TODO_
3. **Task:** _TODO_
