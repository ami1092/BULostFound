# What the frontend still needs from the backend

The pages for these features are finished, but they show sample data or disabled buttons until the backend
supports them. When a feature's routes exist, set it to `true` in `src/lib/features.ts`.

A complete, tested version of all of this (migration and `server.ts`) is on the `front-end-with-full-backend`
branch. Use it, or write your own to match the tables below.

## Conventions

- Every route is under `/api` and uses `requireAuth`. Routes marked **admin** also use `requireAdmin`.
- Errors return a 4xx status and `{ "error": "message the user can read" }`. A 5xx makes post lists show sample data.
- Dates are ISO strings. Routes that change something can return any JSON, e.g. `{ "ok": true }`.
- The exact response shapes are the types in `src/lib/items.ts`, `src/lib/admin.ts` and `src/pages/student/ActivityPage.tsx`.

## Already working

`GET /me`, `GET /items` (admins get all posts with `poster_email`, students get their own, `?scope=mine` always
gets your own), `POST /items` (found items only), `GET /users` (admin), `POST /admins` (admin).

## Still needed

| Feature | Database | Routes |
|---|---|---|
| `lostPosts` | On items: `post_type` (`lost` or `found`), `created_at` | `POST /items` accepts `post_type`; `GET /items` returns both columns |
| `editPosts` | On items: `updated_at` | `PATCH /items/:id`: own posts only, refused while the post has a match |
| `deletePosts` | On items: `deleted_at`, `deleted_by`, `deletion_reason` | `DELETE /items/:id` with `{ reason }`: own posts, or any post for admins, who must give a reason |
| `postStatus` | On items: `reviewed_at`, `reviewed_by`, `resolved_at` | `GET /items` returns `resolved_at` and, for admins, `status`; `POST /items/:id/resolve` (own posts) |
| `adminQuestions` | Table of questions: post, admin, message, reply, dates | `GET /items` returns `info_requests`; `POST /items/:id/info-requests` with `{ message }` (**admin**); `POST /info-requests/:id/reply` with `{ response }` (own posts) |
| `matching` (needs `lostPosts`) | Table of matches: lost post, found post, status, dates. On items: `no_match_at` | See below |
| `accessRequests` | Table of requests: user, status, reviewer, dates | `GET /me` returns `admin_request`; `POST /admin-requests`; `GET /admin-requests` (**admin**); `POST /admin-requests/:id/approve` and `/deny` (**admin**) |
| `activity` | None of its own | `GET /activity`: the user's own events, newest first |

### Statuses

`status` is worked out by the server. Use the first one that fits:

| `status` | When |
|---|---|
| `resolved` | The student marked it as finished |
| `matched` | Has a confirmed match |
| `updated` | The student edited it or replied after `reviewed_at` |
| `possible` | Has a possible match |
| `waiting` | An admin's question has no reply yet |
| `no_match` | `no_match_at` is set |
| `new` | Anything else |

Every admin action on a post sets `reviewed_at`: asking a question, "No matches", and adding, contacting,
confirming or rejecting a match (on both posts). That is what clears `updated`.

### Matching

- `GET /matches` (**admin**): possible and confirmed matches.
- `POST /matches` (**admin**) with `{ lost_item_id, found_item_ids }`: one lost post, one or more found posts.
- `POST /matches/:id/contact`, `/confirm` and `/reject` (**admin**). A post that loses its last possible or confirmed match
  this way gets `no_match_at` set to now, including posts ruled out by confirming another match.
- `GET /items` returns `locked` (has a possible or confirmed match) and, on your own posts, `matches`.

- `POST /items/:id/no-match` (**admin**): "No matches". Sets `no_match_at` to now and counts as reviewing the post.
  Refused if the post has a possible or confirmed match. `DELETE` on the same route clears it.
- `GET /items` returns `no_match_at` to admins. The page hides the post from "To match" until a found item in the same
  category has a later `created_at`. Also clear `no_match_at` when the student edits the post or replies to a question,
  and when a match is added, so the post comes back.

**Privacy:** the server must leave these out of a student's `matches`, not rely on the page to hide them. Until an
admin puts the two people in contact or confirms the match, send only the category and date posted, plus the found
location for the person who lost the item. The name, description, photo and email come after that.

### Also not done

Photo uploads. The form previews a photo but doesn't save it.
