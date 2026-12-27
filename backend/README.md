# BULostFound Backend

Express + TypeScript API for matching lost and found items at Binghamton University.

## Tech stack

- Node.js, Express 5, PostgreSQL
- TypeScript (run in dev with ts-node + nodemon)

## Prerequisites

- Node.js 20+ and npm

## Setup

```bash
cd backend
npm install
cp .env.example .env   # then fill in values
```

## Item photos (Cloudflare R2)

Photos are stored in a Cloudflare R2 bucket, not in Supabase. The browser asks
`POST /api/uploads/image` for a 5-minute upload link, PUTs the photo straight to R2,
then sends the photo's URL as `image_url` when creating (`POST /api/items`) or editing
(`PATCH /api/items/:id`) a post. The backend only accepts photos the same user uploaded,
and checks each one's type (JPG, PNG, WebP) and size (10 MB) before saving it. See `src/storage.ts`.

Once the bucket holds 9 GB or more (`MAX_BUCKET_BYTES`), `POST /api/uploads/image` refuses new
photos with 507 and a message the form shows; posts without a photo still work.
`GET /api/uploads/capacity` returns `{ usedBytes, limitBytes, full }`. The bucket is measured by
listing its files (about one request per 1000 photos) at most once a minute; photos uploaded in
between are added to the last measurement.
To check it from the terminal, without the server running or signing in: `npm run r2:usage`.

Fill in the `R2_*` values in `.env`:

- `R2_ACCOUNT_ID`: R2 overview page in the Cloudflare dashboard, "Account ID".
- `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`: R2 → Manage R2 API Tokens → Create, with
  "Object Read & Write" on this bucket only. The secret is shown once.
- `R2_BUCKET`: the bucket's name.
- `R2_PUBLIC_URL`: the bucket's public address (Settings → Custom Domains, or the r2.dev URL
  while developing), with no trailing slash.

The bucket also needs a CORS policy, or browsers will block uploads. It allows the port set as
`PORT` in `frontend/.env` (the Vite dev server runs on that port too):

```bash
npm run r2:cors -- --dry-run   # show the policy
npm run r2:cors                # apply it to the bucket
```

Run it again whenever `PORT` changes. Put deployed site addresses in `R2_CORS_ORIGINS`
(comma-separated). Changing bucket settings needs an R2 token with "Admin Read & Write": if the
server's token is "Object Read & Write" only, add an admin token's keys as
`R2_ADMIN_ACCESS_KEY_ID` / `R2_ADMIN_SECRET_ACCESS_KEY` (only this script uses them), or paste the
dry-run policy into the bucket's Settings → CORS policy in the Cloudflare dashboard.

## Supabase CLI

- Use the Session pooler string from the Supabase dashboard (Connect). The direct host often fails with ENOTFOUND.
- Get the password from the project owner privately. Never commit .env.

Check it works
npx tsc && node dist/pingDB.js
A timestamp means you're connected. Then start the server with npm run dev once src/server.ts
exists.

Only if you're changing the schema
npx supabase login
npx supabase link --project-ref <PRO
npx supabase migration new <name> # write the SQL, then:
npx supabase db push
Commit the new migration file, and don't edit one that has already been pushed.
