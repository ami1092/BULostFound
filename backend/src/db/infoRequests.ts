import { pool, Queryable } from "./pool";

/** Marks the post as reviewed, if it is still open and has an owner to ask. Returns the number of rows changed. */
export async function markReviewedForInfoRequest(itemId: number, db: Queryable = pool) {
  const { rowCount } = await db.query(
    `UPDATE items SET reviewed_at = now()
       WHERE id = $1 AND deleted_at IS NULL AND resolved_at IS NULL AND user_id IS NOT NULL`,
    [itemId]
  );
  return rowCount;
}

export async function createInfoRequest(itemId: number, requestedBy: string, message: string, db: Queryable = pool) {
  await db.query("INSERT INTO info_requests (item_id, requested_by, message) VALUES ($1, $2, $3)", [itemId, requestedBy, message]);
}

/** Saves the poster's reply and brings the post back from "No matches". Returns the number of rows changed. */
export async function replyToInfoRequest(requestId: number, response: string, userId: string, db: Queryable = pool) {
  const { rowCount } = await db.query(
    `WITH reply AS (
       UPDATE info_requests r SET response = $1, responded_at = now()
       FROM items i
       WHERE r.id = $2 AND r.responded_at IS NULL
         AND i.id = r.item_id AND i.user_id = $3 AND i.deleted_at IS NULL AND i.resolved_at IS NULL
       RETURNING r.item_id
     )
     UPDATE items SET no_match_at = NULL FROM reply WHERE items.id = reply.item_id`,
    [response, requestId, userId]
  );
  return rowCount;
}
