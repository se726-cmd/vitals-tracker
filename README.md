# Vitals Tracker

A Vue 3 public health-journal demo with Supabase and PostgreSQL. Patient examples and starter readings are synthetic; do not enter real health information. This app is for demonstration only and is not medical advice.

## Set up Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql). It creates the tables, row-level security policies, and synthetic starter records.
3. Copy `frontend/.env.example` to `frontend/.env.local`, then set the Supabase project URL and the public anon/publishable key:

   ```text
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
   ```

   The frontend key is public by design; row-level security exposes only the shared synthetic records. **Never put a Supabase `service_role` or secret key in a `VITE_` variable or the frontend.**

## Run the cloud-backed app locally

From the project root:

```sh
cd frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://127.0.0.1:5173`). The site immediately shows the shared synthetic demo records without a login. Use **Add reading** to save a new synthetic measurement to the shared demo.

Patient examples and starter readings are public synthetic demo records. Existing data in `backend/vitals.db` is **not** uploaded or migrated.

## Publish on GitHub Pages

1. In GitHub repository **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (the public anon/publishable key only)
2. In **Settings → Pages**, select **GitHub Actions** as the build and deployment source.
3. Push to `main` or run the **Deploy to GitHub Pages** workflow. It builds the frontend with the `/vitals-tracker/` base path and deploys it to:

   ```text
   https://se726-cmd.github.io/vitals-tracker/
   ```

Anyone can open the site and view or add synthetic demo readings. Added readings are shared by everyone using the demo.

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
