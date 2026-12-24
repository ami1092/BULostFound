# BULostFound Frontend

Mock frontend for the BULostFound backend. Vite + React + TypeScript + Tailwind v4 + shadcn/ui, with Magic UI accents (dot-pattern, shimmer-button, blur-fade).

## Run

```bash
cd frontend
npm install
cp .env.example .env   # fill in the same public Supabase URL + publishable key as backend/src/index.html
npm run dev            # http://localhost:5173
```

Start the backend too (`cd backend && npm run dev`). Vite proxies `/api` to `http://localhost:3000`. If the backend can't be reached, the post lists show read-only sample data from `src/mock/items.ts`.

**One-time Supabase setup:** add `http://localhost:5173/login` to Supabase → Authentication → URL Configuration → Redirect URLs. Without it, Google sends you back to the Site URL instead.

## Unfinished features

Some pages show sample data because the backend doesn't support them yet. `src/lib/features.ts` lists them, and [BACKEND_TODO.md](BACKEND_TODO.md) describes the routes they need.

## Routes

| Route | What it is |
|---|---|
| `/login` | Google sign-in (same flow as `backend/src/index.html`) |
| `/auth-error?reason=domain\|failed\|expired` | Error screens: non-Binghamton account, sign-in failure, expired session |
| `/` | My posts: your own lost and found posts, with matches and questions from admins |
| `/post`, `/posts/:id/edit` | Post or edit a lost or found item |
| `/activity` | Updates on your posts, matches and requests |
| `/profile` | Account details, and requesting admin access |
| `/admin` | Admin home: how many things need action, and how to use the admin pages |
| `/admin/posts` | Admins: every post, with search and filters |
| `/admin/matching` | Admins: match a lost item with found items |
| `/admin/access` | Admins: approve requests or add an admin by email |

Admins can switch to the student pages with **View as student** in the header. The backend checks the role on every admin request, so the frontend only decides which pages to show.

Baxter images in `public/baxter/` are official Binghamton material: the photo is from the binghamton.edu news blog and the B logo is from the athletics site. Binghamton requires licensing approval before spirit marks are used publicly (https://www.binghamton.edu/communications-and-marketing/branding/athletics/licensing.html), so get approval before deploying.
