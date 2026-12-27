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

Fill in the `R2_*` values in `.env`:

- `R2_ACCOUNT_ID`: R2 overview page in the Cloudflare dashboard, "Account ID".
- `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`: R2 → Manage R2 API Tokens → Create, with
  "Object Read & Write" on this bucket only. The secret is shown once.
- `R2_BUCKET`: the bucket's name.
- `R2_PUBLIC_URL`: the bucket's public address (Settings → Custom Domains, or the r2.dev URL
  while developing), with no trailing slash.

The bucket also needs a CORS policy (Settings → CORS policy) that allows the frontend to upload:

```json
[
  {
    "AllowedOrigins": ["http://localhost:5173"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

Add the deployed site's address to `AllowedOrigins` when it goes live.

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
