//Server will be run here with: npm run dev
// Every /api route needs a signed-in Binghamton account (requireAuth). Admin-only routes also use requireAdmin.
// Students only ever receive their own posts; the limited view of a match is built in STUDENT_MATCHES.

import "dotenv/config";
import { requireAuth, requireAdmin } from './middleware/auth'

const express = require("express");
const { Pool } = require("pg");

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.get("/status", (req: any, res: any) => {
  res.json({
    ok: true,
    message: "Server is running",
    timestamp: new Date().toISOString(),
  });
});

// ---------- Helpers ----------

/** An error whose message is safe to send to the user. */
class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Runs a route and turns errors into JSON responses. `failure` is the message for unexpected ones. */
const route = (failure: string, handler: (req: any, res: any) => Promise<unknown>) =>
  async (req: any, res: any) => {
    try {
      await handler(req, res);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ error: err.message });
      }
      console.error(`${failure}:`, err);
      res.status(500).json({ error: failure });
    }
  };

/** Runs several queries so that either all of them are saved or none are. */
async function transaction<T>(work: (client: any) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

const isId = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) > 0 && (value as number) <= 2147483647;

function idParam(req: any): number {
  const id = Number(req.params.id);
  if (!isId(id)) throw new HttpError(400, "Invalid id");
  return id;
}

/** Reads a required piece of text from the request body. */
function textField(body: any, field: string, label: string, max: number): string {
  const value = typeof body?.[field] === "string" ? body[field].trim() : "";
  if (!value) throw new HttpError(400, `${label} is required`);
  if (value.length > max) throw new HttpError(400, `${label} must be ${max} characters or fewer`);
  return value;
}

async function isAdmin(userId: string): Promise<boolean> {
  const { rows } = await pool.query("SELECT role FROM users WHERE id = $1", [userId]);
  return rows[0]?.role === "admin";
}

const ITEM_TYPES = ["keys", "wallet", "phone", "electronics", "clothing", "accessories", "documents", "bottle", "other"];

/** The fields a person can fill in, both when posting and when editing. */
function itemFields(body: any) {
  const item_type = textField(body, "item_type", "Category", 50);
  if (!ITEM_TYPES.includes(item_type)) throw new HttpError(400, "Unknown category");
  return {
    item_name: textField(body, "item_name", "Item name", 255),
    item_description: textField(body, "item_description", "Description", 200),
    item_type,
    found_location: textField(body, "found_location", "Location", 255),
  };
}

// ---------- Queries for posts (i = the post) ----------

/** True while the post has a possible or confirmed match, which locks editing. */
const LOCKED = `EXISTS (
  SELECT 1 FROM matches m
  WHERE i.id IN (m.lost_item_id, m.found_item_id) AND m.status IN ('possible', 'confirmed')
)`;

const ITEM_COLUMNS = `
  i.id, i.item_name, i.item_description, i.image_url, i.item_type, i.found_location, i.user_id,
  i.post_type, i.created_at, i.updated_at, i.resolved_at,
  ${LOCKED} AS locked,
  COALESCE((
    SELECT json_agg(json_build_object(
      'id', r.id, 'message', r.message, 'created_at', r.created_at,
      'response', r.response, 'responded_at', r.responded_at
    ) ORDER BY r.id)
    FROM info_requests r WHERE r.item_id = i.id
  ), '[]') AS info_requests`;

/** What admins see as the state of a post: the first one that fits. reviewed_at is the last time an admin acted on it. */
const POST_STATUS = `CASE
  WHEN i.resolved_at IS NOT NULL THEN 'resolved'
  WHEN EXISTS (SELECT 1 FROM matches m WHERE i.id IN (m.lost_item_id, m.found_item_id) AND m.status = 'confirmed') THEN 'matched'
  WHEN i.updated_at > i.reviewed_at
    OR EXISTS (SELECT 1 FROM info_requests r WHERE r.item_id = i.id AND r.responded_at > i.reviewed_at) THEN 'updated'
  WHEN ${LOCKED} THEN 'possible'
  WHEN EXISTS (SELECT 1 FROM info_requests r WHERE r.item_id = i.id AND r.responded_at IS NULL) THEN 'waiting'
  WHEN i.no_match_at IS NOT NULL THEN 'no_match'
  ELSE 'new'
END`;

/**
 * Matches as the poster sees them (o = the other person's post). Until an admin puts the two people
 * in contact, only the category, date and (for the person searching) the found location are sent.
 */
const STUDENT_MATCHES = `COALESCE((
  SELECT json_agg(json_build_object(
    'id', m.id,
    'status', m.status,
    'created_at', m.created_at,
    'contact_shared', m.contact_shared_at IS NOT NULL,
    'item_type', o.item_type,
    'posted_at', o.created_at,
    'location', CASE WHEN m.contact_shared_at IS NOT NULL OR o.post_type = 'found' THEN o.found_location END,
    'item_name', CASE WHEN m.contact_shared_at IS NOT NULL THEN o.item_name END,
    'item_description', CASE WHEN m.contact_shared_at IS NOT NULL THEN o.item_description END,
    'image_url', CASE WHEN m.contact_shared_at IS NOT NULL THEN o.image_url END,
    'email', CASE WHEN m.contact_shared_at IS NOT NULL THEN ou.email END
  ) ORDER BY m.id DESC)
  FROM matches m
  JOIN items o ON o.id = CASE WHEN m.lost_item_id = i.id THEN m.found_item_id ELSE m.lost_item_id END
  LEFT JOIN users ou ON ou.id = o.user_id
  WHERE i.id IN (m.lost_item_id, m.found_item_id) AND m.status <> 'rejected' AND o.deleted_at IS NULL
), '[]')`;

/** Run after matches change: counts as an admin acting on these posts, and any left without a match become "No matches". */
const matchesChanged = (client: any, itemIds: number[]) =>
  client.query(
    `UPDATE items i SET reviewed_at = now(), no_match_at = CASE WHEN NOT ${LOCKED} THEN now() END WHERE i.id = ANY($1::int[])`,
    [itemIds]
  );

const bothPosts = (matches: any[]) => matches.flatMap((m) => [m.lost_item_id, m.found_item_id]);

// ---------- Account ----------

app.get("/api/me", requireAuth, route("Failed to fetch your account", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.role, u.created_at,
            (SELECT r.status FROM admin_requests r WHERE r.user_id = u.id ORDER BY r.id DESC LIMIT 1) AS admin_request
     FROM users u WHERE u.id = $1`,
    [req.user.id]
  );
  if (!rows[0]) throw new HttpError(404, "User not found in database");
  res.json(rows[0]);
}));

app.get("/api/users", requireAuth, requireAdmin, route("Failed to fetch users", async (req, res) => {
  const result = await pool.query("SELECT * FROM users ORDER BY created_at DESC");
  res.json(result.rows);
}));

// ---------- Posts ----------

// Admins get every post. Everyone else, and admins asking for ?scope=mine, get only their own.
app.get("/api/items", requireAuth, route("Failed to fetch items", async (req, res) => {
  if (req.query.scope !== "mine" && (await isAdmin(req.user.id))) {
    const { rows } = await pool.query(
      `SELECT ${ITEM_COLUMNS}, i.no_match_at, ${POST_STATUS} AS status, u.email AS poster_email
       FROM items i LEFT JOIN users u ON u.id = i.user_id
       WHERE i.deleted_at IS NULL
       ORDER BY i.id DESC`
    );
    return res.json(rows);
  }

  const { rows } = await pool.query(
    `SELECT ${ITEM_COLUMNS}, ${STUDENT_MATCHES} AS matches
     FROM items i
     WHERE i.deleted_at IS NULL AND i.user_id = $1
     ORDER BY i.id DESC`,
    [req.user.id]
  );
  res.json(rows);
}));

app.post("/api/items", requireAuth, route("Failed to create item", async (req, res) => {
  const fields = itemFields(req.body);
  const post_type = req.body.post_type;
  if (post_type !== "lost" && post_type !== "found") {
    throw new HttpError(400, "Say whether the item was lost or found");
  }

  // The photo is optional: store an empty string (the column is NOT NULL) and let
  // the frontend show its "No image for item" placeholder.
  const imageUrl = typeof req.body.image_url === "string" ? req.body.image_url.trim() : "";

  const { rows } = await pool.query(
    `INSERT INTO items (item_name, item_description, image_url, item_type, found_location, user_id, post_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, item_name, post_type`,
    [fields.item_name, fields.item_description, imageUrl, fields.item_type, fields.found_location, req.user.id, post_type]
  );
  res.status(201).json(rows[0]);
}));

// Edit your own post. Whether it is lost or found can't be changed.
app.patch("/api/items/:id", requireAuth, route("Failed to update item", async (req, res) => {
  const id = idParam(req);
  const fields = itemFields(req.body);
  await transaction(async (client) => {
    // Lock the post first, so a match being added at the same moment is seen by the check below
    const { rows } = await client.query(
      "SELECT resolved_at FROM items WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL FOR UPDATE",
      [id, req.user.id]
    );
    if (!rows[0]) throw new HttpError(404, "Post not found");
    if (rows[0].resolved_at) throw new HttpError(409, "Resolved posts can't be edited");
    const { rowCount } = await client.query(
      `UPDATE items i
       SET item_name = $1, item_description = $2, item_type = $3, found_location = $4, updated_at = now(), no_match_at = NULL
       WHERE i.id = $5 AND NOT ${LOCKED}`,
      [fields.item_name, fields.item_description, fields.item_type, fields.found_location, id]
    );
    if (!rowCount) throw new HttpError(409, "This post can't be edited while it has a match");
  });
  res.json({ ok: true });
}));

app.post("/api/items/:id/resolve", requireAuth, route("Failed to resolve item", async (req, res) => {
  const { rowCount } = await pool.query(
    `UPDATE items SET resolved_at = COALESCE(resolved_at, now())
     WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
    [idParam(req), req.user.id]
  );
  if (!rowCount) throw new HttpError(404, "Post not found");
  res.json({ ok: true });
}));

// Delete your own post, or any post as an admin. Admins must give a reason, which the poster sees.
app.delete("/api/items/:id", requireAuth, route("Failed to delete item", async (req, res) => {
  const id = idParam(req);
  const { rows } = await pool.query("SELECT user_id FROM items WHERE id = $1 AND deleted_at IS NULL", [id]);
  const isOwner = rows[0]?.user_id === req.user.id;
  if (!rows[0] || (!isOwner && !(await isAdmin(req.user.id)))) throw new HttpError(404, "Post not found");
  const reason = isOwner && !req.body?.reason ? null : textField(req.body, "reason", "A reason", 500);

  await transaction(async (client) => {
    await client.query(
      "UPDATE items SET deleted_at = now(), deleted_by = $2, deletion_reason = $3 WHERE id = $1 AND deleted_at IS NULL",
      [id, req.user.id, reason]
    );
    // Free the other post so it can be edited and matched again
    const { rows: freed } = await client.query(
      `UPDATE matches SET status = 'rejected', decided_at = now()
       WHERE $1 IN (lost_item_id, found_item_id) AND status <> 'rejected'
       RETURNING lost_item_id, found_item_id`,
      [id]
    );
    await matchesChanged(client, bothPosts(freed));
  });
  res.json({ ok: true });
}));

// "No matches": an admin checked and nothing fits. The page brings a lost post back when a later found item suits it.
app.post("/api/items/:id/no-match", requireAuth, requireAdmin, route("Failed to update the post", async (req, res) => {
  const { rowCount } = await pool.query(
    `UPDATE items i SET no_match_at = now(), reviewed_at = now()
     WHERE i.id = $1 AND i.deleted_at IS NULL AND i.resolved_at IS NULL AND NOT ${LOCKED}`,
    [idParam(req)]
  );
  if (!rowCount) throw new HttpError(409, "This post has a match, is resolved or no longer exists");
  res.json({ ok: true });
}));

app.delete("/api/items/:id/no-match", requireAuth, requireAdmin, route("Failed to update the post", async (req, res) => {
  const { rowCount } = await pool.query("UPDATE items SET no_match_at = NULL WHERE id = $1 AND deleted_at IS NULL", [idParam(req)]);
  if (!rowCount) throw new HttpError(404, "Post not found");
  res.json({ ok: true });
}));

// ---------- Information requests ----------

app.post("/api/items/:id/info-requests", requireAuth, requireAdmin, route("Failed to request information", async (req, res) => {
  const id = idParam(req);
  const message = textField(req.body, "message", "A question", 500);
  await transaction(async (client) => {
    const { rowCount } = await client.query(
      `UPDATE items SET reviewed_at = now()
       WHERE id = $1 AND deleted_at IS NULL AND resolved_at IS NULL AND user_id IS NOT NULL`,
      [id]
    );
    if (!rowCount) throw new HttpError(409, "This post is resolved, deleted or has no owner to ask");
    await client.query("INSERT INTO info_requests (item_id, requested_by, message) VALUES ($1, $2, $3)", [id, req.user.id, message]);
  });
  res.status(201).json({ ok: true });
}));

app.post("/api/info-requests/:id/reply", requireAuth, route("Failed to send your reply", async (req, res) => {
  const response = textField(req.body, "response", "A reply", 1000);
  const { rowCount } = await pool.query(
    `WITH reply AS (
       UPDATE info_requests r SET response = $1, responded_at = now()
       FROM items i
       WHERE r.id = $2 AND r.responded_at IS NULL
         AND i.id = r.item_id AND i.user_id = $3 AND i.deleted_at IS NULL AND i.resolved_at IS NULL
       RETURNING r.item_id
     )
     UPDATE items SET no_match_at = NULL FROM reply WHERE items.id = reply.item_id`,
    [response, idParam(req), req.user.id]
  );
  if (!rowCount) throw new HttpError(404, "This request was already answered or no longer exists");
  res.json({ ok: true });
}));

// ---------- Matches (admins only) ----------

app.get("/api/matches", requireAuth, requireAdmin, route("Failed to fetch matches", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT m.id, m.lost_item_id, m.found_item_id, m.status, m.created_at, m.contact_shared_at
     FROM matches m
     WHERE m.status <> 'rejected'
     ORDER BY m.id DESC`
  );
  res.json(rows);
}));

// Link one lost post to one or more found posts as possible matches
app.post("/api/matches", requireAuth, requireAdmin, route("Failed to create matches", async (req, res) => {
  const lostId = req.body?.lost_item_id;
  const foundIds: unknown = req.body?.found_item_ids;
  if (!isId(lostId) || !Array.isArray(foundIds) || !foundIds.length || !foundIds.every(isId)) {
    throw new HttpError(400, "Choose one lost post and at least one found post");
  }
  const uniqueFoundIds = [...new Set(foundIds)];

  await transaction(async (client) => {
    // FOR UPDATE makes edits to these posts wait, so the edit lock can't be missed
    const { rows } = await client.query(
      `SELECT i.id, i.post_type FROM items i
       WHERE i.id = ANY($1::int[]) AND i.deleted_at IS NULL AND i.resolved_at IS NULL
       ORDER BY i.id FOR UPDATE`,
      [[lostId, ...uniqueFoundIds]]
    );
    const typeOf = new Map(rows.map((r: any) => [r.id, r.post_type]));
    if (typeOf.get(lostId) !== "lost" || uniqueFoundIds.some((id) => typeOf.get(id) !== "found")) {
      throw new HttpError(409, "One of these posts is no longer available to match");
    }
    const confirmed = await client.query(
      "SELECT 1 FROM matches WHERE status = 'confirmed' AND (lost_item_id = $1 OR found_item_id = ANY($2::int[]))",
      [lostId, uniqueFoundIds]
    );
    if (confirmed.rows.length) throw new HttpError(409, "One of these posts already has a confirmed match");

    // A pair that was rejected before can be suggested again
    await client.query(
      `INSERT INTO matches (lost_item_id, found_item_id, created_by)
       SELECT $1, f, $3 FROM unnest($2::int[]) AS f
       ON CONFLICT (lost_item_id, found_item_id) DO UPDATE
         SET status = 'possible', created_by = EXCLUDED.created_by, created_at = now(),
             contact_shared_at = NULL, decided_at = NULL
         WHERE matches.status = 'rejected'`,
      [lostId, uniqueFoundIds, req.user.id]
    );
    await matchesChanged(client, [lostId, ...uniqueFoundIds]);
  });
  res.status(201).json({ ok: true });
}));

// contact: both people see each other's email and full post while the match is still only possible
// confirm: also shares contact, and rules out the other possible matches for both posts
// reject:  rules out a possible match, or undoes a confirmed one
const SHARE_CONTACT = "contact_shared_at = COALESCE(contact_shared_at, now())";
const MATCH_ACTIONS = {
  contact: { set: SHARE_CONTACT, when: "status <> 'rejected'" },
  confirm: { set: `status = 'confirmed', decided_at = now(), ${SHARE_CONTACT}`, when: "status = 'possible'" },
  reject: { set: "status = 'rejected', decided_at = now()", when: "status <> 'rejected'" },
};

for (const [action, { set, when }] of Object.entries(MATCH_ACTIONS)) {
  app.post(`/api/matches/:id/${action}`, requireAuth, requireAdmin, route("Failed to update the match", async (req, res) => {
    const id = idParam(req);
    try {
      await transaction(async (client) => {
        const { rows: changed } = await client.query(
          `UPDATE matches SET ${set} WHERE id = $1 AND ${when} RETURNING lost_item_id, found_item_id`,
          [id]
        );
        if (!changed[0]) throw new HttpError(409, "This match was already decided");
        if (action === "confirm") {
          const { rows: ruledOut } = await client.query(
            `UPDATE matches SET status = 'rejected', decided_at = now()
             WHERE status = 'possible' AND (lost_item_id = $1 OR found_item_id = $2)
             RETURNING lost_item_id, found_item_id`,
            [changed[0].lost_item_id, changed[0].found_item_id]
          );
          changed.push(...ruledOut);
        }
        await matchesChanged(client, bothPosts(changed));
      });
    } catch (err: any) {
      // 23505 = unique violation: another match for one of these posts was confirmed first
      if (err?.code === "23505") throw new HttpError(409, "One of these posts already has a confirmed match");
      throw err;
    }
    res.json({ ok: true });
  }));
}

// ---------- Admin access ----------

app.get("/api/admin-requests", requireAuth, requireAdmin, route("Failed to fetch admin requests", async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.id, r.created_at, u.email
     FROM admin_requests r JOIN users u ON u.id = r.user_id
     WHERE r.status = 'pending' ORDER BY r.id`
  );
  res.json(rows);
}));

app.post("/api/admin-requests", requireAuth, route("Failed to request admin access", async (req, res) => {
  if (await isAdmin(req.user.id)) throw new HttpError(409, "You are already an admin");
  const { rowCount } = await pool.query(
    "INSERT INTO admin_requests (user_id) VALUES ($1) ON CONFLICT (user_id) WHERE status = 'pending' DO NOTHING",
    [req.user.id]
  );
  if (!rowCount) throw new HttpError(409, "You already have a request waiting");
  res.status(201).json({ ok: true });
}));

const decideAdminRequest = (status: "approved" | "denied") =>
  route("Failed to update the request", async (req, res) => {
    await transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE admin_requests SET status = $2, reviewed_by = $3, reviewed_at = now()
         WHERE id = $1 AND status = 'pending' RETURNING user_id`,
        [idParam(req), status, req.user.id]
      );
      if (!rows[0]) throw new HttpError(409, "This request was already handled");
      if (status === "approved") {
        await client.query("UPDATE users SET role = 'admin' WHERE id = $1", [rows[0].user_id]);
      }
    });
    res.json({ ok: true });
  });

app.post("/api/admin-requests/:id/approve", requireAuth, requireAdmin, decideAdminRequest("approved"));
app.post("/api/admin-requests/:id/deny", requireAuth, requireAdmin, decideAdminRequest("denied"));

// Make someone an admin by email. They must have signed in at least once.
app.post("/api/admins", requireAuth, requireAdmin, route("Failed to authorize this account", async (req, res) => {
  const email = textField(req.body, "email", "An email", 255).toLowerCase();
  await transaction(async (client) => {
    const { rows } = await client.query(
      "UPDATE users SET role = 'admin' WHERE lower(email) = $1 RETURNING id",
      [email]
    );
    if (!rows[0]) throw new HttpError(404, "No account with that email. They need to sign in once first.");
    await client.query(
      `UPDATE admin_requests SET status = 'approved', reviewed_by = $2, reviewed_at = now()
       WHERE user_id = $1 AND status = 'pending'`,
      [rows[0].id, req.user.id]
    );
  });
  res.json({ ok: true });
}));

// ---------- Activity ----------

// Your own history, worked out from the dates on your posts, matches and requests
app.get("/api/activity", requireAuth, route("Failed to fetch activity", async (req, res) => {
  const { rows } = await pool.query(
    `WITH mine AS (
       SELECT id, item_name, post_type, created_at, updated_at, resolved_at, deleted_at, deleted_by, deletion_reason
       FROM items WHERE user_id = $1
     ), my_matches AS (
       SELECT m.status, m.created_at, m.contact_shared_at, m.decided_at, mine.id, mine.item_name, mine.post_type, mine.deleted_at
       FROM matches m JOIN mine ON mine.id IN (m.lost_item_id, m.found_item_id)
     ), events AS (
       SELECT 'posted' AS kind, created_at AS at, id AS item_id, item_name, post_type, NULL AS detail, deleted_at FROM mine
       UNION ALL SELECT 'edited', updated_at, id, item_name, post_type, NULL, deleted_at FROM mine
       UNION ALL SELECT 'resolved', resolved_at, id, item_name, post_type, NULL, deleted_at FROM mine
       UNION ALL SELECT CASE WHEN deletion_reason IS NULL THEN 'deleted' ELSE 'removed' END,
                        deleted_at, id, item_name, post_type, deletion_reason, deleted_at FROM mine
       UNION ALL SELECT 'match_possible', created_at, id, item_name, post_type, NULL, deleted_at FROM my_matches
       UNION ALL SELECT 'match_contact', contact_shared_at, id, item_name, post_type, NULL, deleted_at FROM my_matches
                 WHERE status <> 'rejected'
       UNION ALL SELECT 'match_' || status, decided_at, id, item_name, post_type, NULL, deleted_at FROM my_matches
       UNION ALL SELECT 'info_requested', r.created_at, mine.id, item_name, post_type, r.message, deleted_at
                 FROM info_requests r JOIN mine ON mine.id = r.item_id
       UNION ALL SELECT 'info_replied', r.responded_at, mine.id, item_name, post_type, r.response, deleted_at
                 FROM info_requests r JOIN mine ON mine.id = r.item_id
       UNION ALL SELECT 'admin_requested', created_at, NULL, NULL, NULL, NULL, NULL FROM admin_requests WHERE user_id = $1
       UNION ALL SELECT 'admin_' || status, reviewed_at, NULL, NULL, NULL, NULL, NULL FROM admin_requests WHERE user_id = $1
     )
     -- item_id is only sent while the post can still be opened
     SELECT kind, at, CASE WHEN deleted_at IS NULL THEN item_id END AS item_id, item_name, post_type, detail
     FROM events WHERE at IS NOT NULL
     ORDER BY at DESC LIMIT 100`,
    [req.user.id]
  );
  res.json(rows);
}));

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});