//Server will be run here with: npm run dev
// Every /api route needs a signed-in Binghamton account (requireAuth). Admin-only routes also use requireAdmin.
// Students only ever receive their own posts; the limited view of a match is built in STUDENT_MATCHES (src/db/fragments.ts).
// All SQL lives in src/db/; routes call the functions it exports.

import "dotenv/config";
import { requireAuth, requireAdmin } from './middleware/auth'
import * as db from "./db";
import { transaction } from "./db";
import {
  bucketUsage,
  checkUploadedImage,
  createImageUpload,
  deleteImage,
  IMAGE_TYPES,
  ImageError,
  MAX_IMAGE_BYTES,
  StorageFullError,
} from "./storage";

const express = require("express");

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());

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

const ITEM_TYPES = ["keys", "wallet", "phone", "electronics", "clothing", "accessories", "documents", "bottle", "other"];

/** The fields a person can fill in, both when posting and when editing. */
function itemFields(body: any): db.ItemFields {
  const item_type = textField(body, "item_type", "Category", 50);
  if (!ITEM_TYPES.includes(item_type)) throw new HttpError(400, "Unknown category");
  return {
    item_name: textField(body, "item_name", "Item name", 255),
    item_description: textField(body, "item_description", "Description", 200),
    item_type,
    found_location: textField(body, "found_location", "Location", 255),
  };
}

/**
 * Reads an optional photo URL from the request body and checks that it is a finished upload
 * of the user's own (see src/storage.ts). Returns "" for no photo, or undefined if the field was left out.
 */
async function imageField(body: any, userId: string): Promise<string | undefined> {
  if (body?.image_url === undefined) return undefined;
  if (typeof body.image_url !== "string") throw new HttpError(400, "Invalid photo");
  const imageUrl = body.image_url.trim();
  if (!imageUrl) return "";
  try {
    await checkUploadedImage(imageUrl, userId);
  } catch (err) {
    if (err instanceof ImageError) throw new HttpError(400, err.message);
    throw err;
  }
  return imageUrl;
}

/** Removes a photo from the bucket once no post uses it any more. */
async function deleteUnusedImage(imageUrl: string | undefined) {
  if (imageUrl && !(await db.imageInUse(imageUrl))) await deleteImage(imageUrl);
}

const bothPosts = (matches: any[]) => matches.flatMap((m) => [m.lost_item_id, m.found_item_id]);

// ---------- Account ----------

app.get("/api/me", requireAuth, route("Failed to fetch your account", async (req, res) => {
  const account = await db.getAccount(req.user.id);
  if (!account) throw new HttpError(404, "User not found in database");
  res.json(account);
}));

app.get("/api/users", requireAuth, requireAdmin, route("Failed to fetch users", async (req, res) => {
  res.json(await db.listUsers());
}));

// ---------- Posts ----------

// Admins get every post. Everyone else, and admins asking for ?scope=mine, get only their own.
app.get("/api/items", requireAuth, route("Failed to fetch items", async (req, res) => {
  if (req.query.scope !== "mine" && (await db.isAdmin(req.user.id))) {
    return res.json(await db.listAllItems());
  }
  res.json(await db.listItemsByOwner(req.user.id));
}));

app.post("/api/items", requireAuth, route("Failed to create item", async (req, res) => {
  const fields = itemFields(req.body);
  const post_type = req.body.post_type;
  if (post_type !== "lost" && post_type !== "found") {
    throw new HttpError(400, "Say whether the item was lost or found");
  }

  // The photo is optional: store an empty string (the column is NOT NULL) and let
  // the frontend show its "No image for item" placeholder.
  const imageUrl = (await imageField(req.body, req.user.id)) ?? "";

  let created;
  try {
    created = await db.createItem(fields, imageUrl, req.user.id, post_type);
  } catch (err) {
    // The post wasn't saved, so don't leave its photo in the bucket
    await deleteUnusedImage(imageUrl);
    throw err;
  }
  res.status(201).json(created);
}));

// ---------- Photos ----------

// A short-lived link to upload one item photo straight to the R2 bucket (see src/storage.ts).
// Send { contentType, size }; get back { uploadUrl, imageUrl }. PUT the file to uploadUrl with the
// same Content-Type, then send imageUrl as image_url when creating or editing the post.
app.post("/api/uploads/image", requireAuth, route("Failed to prepare the photo upload", async (req, res) => {
  const { contentType, size } = req.body ?? {};
  if (typeof contentType !== "string" || !IMAGE_TYPES[contentType]) {
    throw new HttpError(400, "Choose a JPG, PNG or WebP image.");
  }
  if (typeof size !== "number" || !(size > 0)) throw new HttpError(400, "Invalid photo size");
  if (size > MAX_IMAGE_BYTES) throw new HttpError(400, "Keep the photo under 10 MB.");
  try {
    res.json(await createImageUpload(req.user.id, contentType, size));
  } catch (err) {
    // 507 Insufficient Storage: the bucket holds 9 GB or more (see MAX_BUCKET_BYTES in src/storage.ts)
    if (err instanceof StorageFullError) throw new HttpError(507, err.message);
    throw err;
  }
}));

// How full the photo bucket is: { usedBytes, limitBytes, full }. When full, new photos are refused.
app.get("/api/uploads/capacity", requireAuth, route("Failed to check photo storage", async (req, res) => {
  res.json(await bucketUsage());
}));

// Edit your own post. Whether it is lost or found can't be changed.
// Send image_url to replace the photo ("" removes it); leave it out to keep the current one.
app.patch("/api/items/:id", requireAuth, route("Failed to update item", async (req, res) => {
  const id = idParam(req);
  const fields = itemFields(req.body);
  const imageUrl = await imageField(req.body, req.user.id);
  let oldImageUrl = "";
  try {
    await transaction(async (client) => {
      // Lock the post first, so a match being added at the same moment is seen by the check below
      const item = await db.lockOwnItem(id, req.user.id, client);
      if (!item) throw new HttpError(404, "Post not found");
      if (item.resolved_at) throw new HttpError(409, "Resolved posts can't be edited");
      const rowCount = await db.updateUnlockedItem(id, fields, imageUrl, client);
      if (!rowCount) throw new HttpError(409, "This post can't be edited while it has a match");
      oldImageUrl = item.image_url;
    });
  } catch (err) {
    // The new photo wasn't saved on the post, so don't leave it in the bucket
    await deleteUnusedImage(imageUrl);
    throw err;
  }
  // The post's old photo is left over once a new one (or none) has been saved
  if (imageUrl !== undefined && oldImageUrl !== imageUrl) await deleteUnusedImage(oldImageUrl);
  res.json({ ok: true });
}));

app.post("/api/items/:id/resolve", requireAuth, route("Failed to resolve item", async (req, res) => {
  const rowCount = await db.resolveOwnItem(idParam(req), req.user.id);
  if (!rowCount) throw new HttpError(404, "Post not found");
  res.json({ ok: true });
}));

// Delete your own post, or any post as an admin. Admins must give a reason, which the poster sees.
app.delete("/api/items/:id", requireAuth, route("Failed to delete item", async (req, res) => {
  const id = idParam(req);
  const item = await db.getItemOwner(id);
  const isOwner = item?.user_id === req.user.id;
  if (!item || (!isOwner && !(await db.isAdmin(req.user.id)))) throw new HttpError(404, "Post not found");
  const reason = isOwner && !req.body?.reason ? null : textField(req.body, "reason", "A reason", 500);

  await transaction(async (client) => {
    await db.softDeleteItem(id, req.user.id, reason, client);
    // Free the other post so it can be edited and matched again
    const freed = await db.rejectMatchesForItem(id, client);
    await db.matchesChanged(bothPosts(freed), client);
  });
  res.json({ ok: true });
}));

// "No matches": an admin checked and nothing fits. The page brings a lost post back when a later found item suits it.
app.post("/api/items/:id/no-match", requireAuth, requireAdmin, route("Failed to update the post", async (req, res) => {
  const rowCount = await db.markNoMatch(idParam(req));
  if (!rowCount) throw new HttpError(409, "This post has a match, is resolved or no longer exists");
  res.json({ ok: true });
}));

app.delete("/api/items/:id/no-match", requireAuth, requireAdmin, route("Failed to update the post", async (req, res) => {
  const rowCount = await db.clearNoMatch(idParam(req));
  if (!rowCount) throw new HttpError(404, "Post not found");
  res.json({ ok: true });
}));

// ---------- Information requests ----------

app.post("/api/items/:id/info-requests", requireAuth, requireAdmin, route("Failed to request information", async (req, res) => {
  const id = idParam(req);
  const message = textField(req.body, "message", "A question", 500);
  await transaction(async (client) => {
    const rowCount = await db.markReviewedForInfoRequest(id, client);
    if (!rowCount) throw new HttpError(409, "This post is resolved, deleted or has no owner to ask");
    await db.createInfoRequest(id, req.user.id, message, client);
  });
  res.status(201).json({ ok: true });
}));

app.post("/api/info-requests/:id/reply", requireAuth, route("Failed to send your reply", async (req, res) => {
  const response = textField(req.body, "response", "A reply", 1000);
  const rowCount = await db.replyToInfoRequest(idParam(req), response, req.user.id);
  if (!rowCount) throw new HttpError(404, "This request was already answered or no longer exists");
  res.json({ ok: true });
}));

// ---------- Matches (admins only) ----------

app.get("/api/matches", requireAuth, requireAdmin, route("Failed to fetch matches", async (req, res) => {
  res.json(await db.listMatches());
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
    const rows = await db.lockOpenItems([lostId, ...uniqueFoundIds], client);
    const typeOf = new Map(rows.map((r: any) => [r.id, r.post_type]));
    if (typeOf.get(lostId) !== "lost" || uniqueFoundIds.some((id) => typeOf.get(id) !== "found")) {
      throw new HttpError(409, "One of these posts is no longer available to match");
    }
    if (await db.hasConfirmedMatch(lostId, uniqueFoundIds, client)) {
      throw new HttpError(409, "One of these posts already has a confirmed match");
    }

    // A pair that was rejected before can be suggested again
    await db.createPossibleMatches(lostId, uniqueFoundIds, req.user.id, client);
    await db.matchesChanged([lostId, ...uniqueFoundIds], client);
  });
  res.status(201).json({ ok: true });
}));

// contact, confirm and reject are described with MATCH_ACTIONS in src/db/matches.ts
for (const action of Object.keys(db.MATCH_ACTIONS) as db.MatchAction[]) {
  app.post(`/api/matches/:id/${action}`, requireAuth, requireAdmin, route("Failed to update the match", async (req, res) => {
    const id = idParam(req);
    try {
      await transaction(async (client) => {
        const changed = await db.applyMatchAction(action, id, client);
        if (!changed[0]) throw new HttpError(409, "This match was already decided");
        if (action === "confirm") {
          const ruledOut = await db.rejectOtherPossibleMatches(changed[0].lost_item_id, changed[0].found_item_id, client);
          changed.push(...ruledOut);
        }
        await db.matchesChanged(bothPosts(changed), client);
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
  res.json(await db.listPendingAdminRequests());
}));

app.post("/api/admin-requests", requireAuth, route("Failed to request admin access", async (req, res) => {
  if (await db.isAdmin(req.user.id)) throw new HttpError(409, "You are already an admin");
  const rowCount = await db.createAdminRequest(req.user.id);
  if (!rowCount) throw new HttpError(409, "You already have a request waiting");
  res.status(201).json({ ok: true });
}));

const decideAdminRequest = (status: "approved" | "denied") =>
  route("Failed to update the request", async (req, res) => {
    await transaction(async (client) => {
      const request = await db.decidePendingAdminRequest(idParam(req), status, req.user.id, client);
      if (!request) throw new HttpError(409, "This request was already handled");
      if (status === "approved") {
        await db.makeAdmin(request.user_id, client);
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
    const user = await db.makeAdminByEmail(email, client);
    if (!user) throw new HttpError(404, "No account with that email. They need to sign in once first.");
    await db.approvePendingAdminRequestFor(user.id, req.user.id, client);
  });
  res.json({ ok: true });
}));

// ---------- Activity ----------

// Your own history, worked out from the dates on your posts, matches and requests
app.get("/api/activity", requireAuth, route("Failed to fetch activity", async (req, res) => {
  res.json(await db.getActivity(req.user.id));
}));

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
