//Server will be run here with: npm run dev
// Every /api route needs a signed-in Binghamton account (requireAuth). Admin-only routes also use requireAdmin.
// Students only ever receive their own posts. Routes still to be written are listed in frontend/BACKEND_TODO.md.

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

/** The fields a person fills in when posting. */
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

// ---------- Account ----------

app.get("/api/me", requireAuth, route("Failed to fetch your account", async (req, res) => {
  const { rows } = await pool.query(
    "SELECT id, email, role, created_at FROM users WHERE id = $1",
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
      "SELECT i.*, u.email AS poster_email FROM items i LEFT JOIN users u ON u.id = i.user_id ORDER BY i.id DESC"
    );
    return res.json(rows);
  }

  const { rows } = await pool.query("SELECT * FROM items WHERE user_id = $1 ORDER BY id DESC", [req.user.id]);
  res.json(rows);
}));

app.post("/api/items", requireAuth, route("Failed to create item", async (req, res) => {
  const fields = itemFields(req.body);
  // The items table can't tell lost from found yet, so a lost post would be saved as a found one
  if (req.body.post_type === "lost") throw new HttpError(400, "Lost items can't be posted yet");

  // The photo is optional: store an empty string (the column is NOT NULL) and let
  // the frontend show its "No image for item" placeholder.
  const imageUrl = typeof req.body.image_url === "string" ? req.body.image_url.trim() : "";

  const { rows } = await pool.query(
    `INSERT INTO items (item_name, item_description, image_url, item_type, found_location, user_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [fields.item_name, fields.item_description, imageUrl, fields.item_type, fields.found_location, req.user.id]
  );
  res.status(201).json(rows[0]);
}));

// ---------- Admin access ----------

// Make someone an admin by email. They must have signed in at least once.
app.post("/api/admins", requireAuth, requireAdmin, route("Failed to authorize this account", async (req, res) => {
  const email = textField(req.body, "email", "An email", 255).toLowerCase();
  const { rowCount } = await pool.query("UPDATE users SET role = 'admin' WHERE lower(email) = $1", [email]);
  if (!rowCount) throw new HttpError(404, "No account with that email. They need to sign in once first.");
  res.json({ ok: true });
}));

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});