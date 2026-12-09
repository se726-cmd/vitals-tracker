# Vitals Tracker

A Vue 3 health-journal demo with Supabase Auth and PostgreSQL. Patient examples and starter readings are synthetic; do not enter real health information. This app is for personal tracking and is not medical advice.

## Set up Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql). It creates the tables, row-level security policies, and synthetic starter records.
3. In Supabase **Authentication → URL Configuration**, set the Site URL to:

   ```text
   https://se726-cmd.github.io/vitals-tracker/
   ```

   Add that URL and both `http://localhost:5173/` and `http://127.0.0.1:5173/` to the allowed redirect URLs. Email confirmation is supported; new users may need to confirm their address before signing in.
4. Copy `frontend/.env.example` to `frontend/.env.local`, then set the Supabase project URL and the public anon/publishable key:

   ```text
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
   ```

   The frontend key is public by design; row-level security protects account data. **Never put a Supabase `service_role` or secret key in a `VITE_` variable or the frontend.**

## Run the cloud-backed app locally

From the project root:

```sh
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://127.0.0.1:5173`). Create an account on the sign-in page, then use the same email and password on another computer to access that account's saved entries.

Patient examples and starter readings are shared synthetic demo records. New readings and dashboard measurements are attached to the signed-in account; row-level security prevents other accounts from reading or deleting them. Existing data in `backend/vitals.db` is **not** uploaded or migrated.

## Import readings from the earlier local database

The local SQLite database is not uploaded automatically. To export readings that are not already part of the shared synthetic starter dataset, run this from the project root (replace the database path if needed):

```sh
node backend/export-local-readings.js "/path/to/backend/vitals.db" > ~/Desktop/vitals-local-import.json
```

Sign in to the published app with the Supabase account that should own the readings, choose **Import local readings**, and select `vitals-local-import.json`. The importer checks patient IDs and reading values, skips exact duplicates, and attaches imported readings to the signed-in account. Keep the export file private and delete it when the import is complete.

## Publish on GitHub Pages

1. In GitHub repository **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (the public anon/publishable key only)
2. In **Settings → Pages**, select **GitHub Actions** as the build and deployment source.
3. Push to `main` or run the **Deploy to GitHub Pages** workflow. It builds the frontend with the `/vitals-tracker/` base path and deploys it to:

   ```text
   https://se726-cmd.github.io/vitals-tracker/
   ```

4. Confirm the deployed URL is also in the Supabase Auth redirect URL allow list.

Anyone can open the site and create an account. Each account's personal records stay private to that account; a professor using a separate account will see the shared synthetic examples, not your personal entries. Do not share your password.

## Local Express/SQLite coursework API

The Express API remains available for the local backend exercises, but the cloud-backed frontend no longer depends on it. Run the backend separately if you are working on those API routes:

```sh
cd backend
npm install
cp -n .env.example .env
# Set DEMO_PASSWORD in backend/.env
npm run db:reset
npm run dev
```

The backend's demo login and SQLite data are local-only and do not sync with Supabase. SQLite is stored in `backend/vitals.db`; set `DATABASE_PATH` to use another local file. Reset or query the synthetic patient database from the project root:

```sh
node backend/reset-db.js
node backend/query.js "SELECT * FROM patients"
node backend/query.js "SELECT * FROM readings WHERE patient_id = 1"
```

## Other features

- Patient readings are displayed newest first, can be filtered by inclusive date range, and can be exported as CSV.
- Blood pressure trends are drawn as inline SVG; reading thresholds are flagged in the table.
- The drug lookup sends generic-name searches directly to openFDA. Search terms and results are not saved.
- Focused frontend tests: `cd frontend && node --test tests/*.test.js`
