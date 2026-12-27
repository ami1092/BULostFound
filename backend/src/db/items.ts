import { pool, Queryable } from "./pool";
import { ITEM_COLUMNS, LOCKED, POST_STATUS, STUDENT_MATCHES } from "./fragments";

/** The fields a person can fill in, both when posting and when editing. */
export type ItemFields = {
  item_name: string;
  item_description: string;
  item_type: string;
  found_location: string;
};

/** Every post, with its status and the poster's email, for admins. */
export async function listAllItems(db: Queryable = pool) {
  const { rows } = await db.query(
    `SELECT ${ITEM_COLUMNS}, i.no_match_at, ${POST_STATUS} AS status, u.email AS poster_email
       FROM items i LEFT JOIN users u ON u.id = i.user_id
       WHERE i.deleted_at IS NULL
       ORDER BY i.id DESC`
  );
  return rows;
}

/** One person's own posts, with the limited view of their matches. */
export async function listItemsByOwner(userId: string, db: Queryable = pool) {
  const { rows } = await db.query(
    `SELECT ${ITEM_COLUMNS}, ${STUDENT_MATCHES} AS matches
     FROM items i
     WHERE i.deleted_at IS NULL AND i.user_id = $1
     ORDER BY i.id DESC`,
    [userId]
  );
  return rows;
}

/** Returns { id, item_name, post_type } of the new post. */
export async function createItem(
  fields: ItemFields,
  imageUrl: string,
  userId: string,
  postType: "lost" | "found",
  db: Queryable = pool
) {
  const { rows } = await db.query(
    `INSERT INTO items (item_name, item_description, image_url, item_type, found_location, user_id, post_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, item_name, post_type`,
    [fields.item_name, fields.item_description, imageUrl, fields.item_type, fields.found_location, userId, postType]
  );
  return rows[0];
}

/** Locks your own post (FOR UPDATE) for the rest of the transaction. Returns { resolved_at, image_url }, or undefined if not found. */
export async function lockOwnItem(id: number, userId: string, db: Queryable = pool) {
  const { rows } = await db.query(
    "SELECT resolved_at, image_url FROM items WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL FOR UPDATE",
    [id, userId]
  );
  return rows[0];
}

/**
 * Saves the edited fields unless the post is locked by a match. Returns the number of rows changed.
 * `imageUrl` replaces the photo ("" removes it); leave it out to keep the current one.
 */
export async function updateUnlockedItem(id: number, fields: ItemFields, imageUrl?: string, db: Queryable = pool) {
  const { rowCount } = await db.query(
    `UPDATE items i
       SET item_name = $1, item_description = $2, item_type = $3, found_location = $4,
           image_url = COALESCE($6, i.image_url), updated_at = now(), no_match_at = NULL
       WHERE i.id = $5 AND NOT ${LOCKED}`,
    [fields.item_name, fields.item_description, fields.item_type, fields.found_location, id, imageUrl ?? null]
  );
  return rowCount;
}

/** Whether any post, deleted ones included, still shows this photo. */
export async function imageInUse(imageUrl: string, db: Queryable = pool): Promise<boolean> {
  const { rows } = await db.query("SELECT 1 FROM items WHERE image_url = $1 LIMIT 1", [imageUrl]);
  return rows.length > 0;
}

/** Returns the number of rows changed. */
export async function resolveOwnItem(id: number, userId: string, db: Queryable = pool) {
  const { rowCount } = await db.query(
    `UPDATE items SET resolved_at = COALESCE(resolved_at, now())
     WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
    [id, userId]
  );
  return rowCount;
}

/** Returns { user_id } of a post that isn't deleted, or undefined. */
export async function getItemOwner(id: number, db: Queryable = pool) {
  const { rows } = await db.query("SELECT user_id FROM items WHERE id = $1 AND deleted_at IS NULL", [id]);
  return rows[0];
}

export async function softDeleteItem(id: number, deletedBy: string, reason: string | null, db: Queryable = pool) {
  await db.query(
    "UPDATE items SET deleted_at = now(), deleted_by = $2, deletion_reason = $3 WHERE id = $1 AND deleted_at IS NULL",
    [id, deletedBy, reason]
  );
}

/** "No matches": an admin checked and nothing fits. Returns the number of rows changed. */
export async function markNoMatch(id: number, db: Queryable = pool) {
  const { rowCount } = await db.query(
    `UPDATE items i SET no_match_at = now(), reviewed_at = now()
     WHERE i.id = $1 AND i.deleted_at IS NULL AND i.resolved_at IS NULL AND NOT ${LOCKED}`,
    [id]
  );
  return rowCount;
}

/** Returns the number of rows changed. */
export async function clearNoMatch(id: number, db: Queryable = pool) {
  const { rowCount } = await db.query("UPDATE items SET no_match_at = NULL WHERE id = $1 AND deleted_at IS NULL", [id]);
  return rowCount;
}

/** Locks (FOR UPDATE) the posts among these that are still open. Returns their { id, post_type }. */
export async function lockOpenItems(ids: number[], db: Queryable = pool) {
  const { rows } = await db.query(
    `SELECT i.id, i.post_type FROM items i
       WHERE i.id = ANY($1::int[]) AND i.deleted_at IS NULL AND i.resolved_at IS NULL
       ORDER BY i.id FOR UPDATE`,
    [ids]
  );
  return rows;
}

/** Run after matches change: counts as an admin acting on these posts, and any left without a match become "No matches". */
export async function matchesChanged(itemIds: number[], db: Queryable = pool) {
  await db.query(
    `UPDATE items i SET reviewed_at = now(), no_match_at = CASE WHEN NOT ${LOCKED} THEN now() END WHERE i.id = ANY($1::int[])`,
    [itemIds]
  );
}
