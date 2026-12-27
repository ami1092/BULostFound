import { pool, Queryable } from "./pool";

// contact: both people see each other's email and full post while the match is still only possible
// confirm: also shares contact, and rules out the other possible matches for both posts
// reject:  rules out a possible match, or undoes a confirmed one
const SHARE_CONTACT = "contact_shared_at = COALESCE(contact_shared_at, now())";
export const MATCH_ACTIONS = {
  contact: { set: SHARE_CONTACT, when: "status <> 'rejected'" },
  confirm: { set: `status = 'confirmed', decided_at = now(), ${SHARE_CONTACT}`, when: "status = 'possible'" },
  reject: { set: "status = 'rejected', decided_at = now()", when: "status <> 'rejected'" },
};
export type MatchAction = keyof typeof MATCH_ACTIONS;

/** Every match that hasn't been rejected. */
export async function listMatches(db: Queryable = pool) {
  const { rows } = await db.query(
    `SELECT m.id, m.lost_item_id, m.found_item_id, m.status, m.created_at, m.contact_shared_at
     FROM matches m
     WHERE m.status <> 'rejected'
     ORDER BY m.id DESC`
  );
  return rows;
}

/** True if the lost post or any of the found posts already has a confirmed match. */
export async function hasConfirmedMatch(lostId: number, foundIds: number[], db: Queryable = pool) {
  const { rows } = await db.query(
    "SELECT 1 FROM matches WHERE status = 'confirmed' AND (lost_item_id = $1 OR found_item_id = ANY($2::int[]))",
    [lostId, foundIds]
  );
  return rows.length > 0;
}

/** Adds possible matches. A pair that was rejected before can be suggested again. */
export async function createPossibleMatches(lostId: number, foundIds: number[], createdBy: string, db: Queryable = pool) {
  await db.query(
    `INSERT INTO matches (lost_item_id, found_item_id, created_by)
       SELECT $1, f, $3 FROM unnest($2::int[]) AS f
       ON CONFLICT (lost_item_id, found_item_id) DO UPDATE
         SET status = 'possible', created_by = EXCLUDED.created_by, created_at = now(),
             contact_shared_at = NULL, decided_at = NULL
         WHERE matches.status = 'rejected'`,
    [lostId, foundIds, createdBy]
  );
}

/** Applies contact, confirm or reject. Returns the { lost_item_id, found_item_id } of the match if it changed. */
export async function applyMatchAction(action: MatchAction, id: number, db: Queryable = pool) {
  const { set, when } = MATCH_ACTIONS[action];
  const { rows } = await db.query(
    `UPDATE matches SET ${set} WHERE id = $1 AND ${when} RETURNING lost_item_id, found_item_id`,
    [id]
  );
  return rows;
}

/** After a confirm: rules out the other possible matches for both posts. Returns their { lost_item_id, found_item_id }. */
export async function rejectOtherPossibleMatches(lostId: number, foundId: number, db: Queryable = pool) {
  const { rows } = await db.query(
    `UPDATE matches SET status = 'rejected', decided_at = now()
             WHERE status = 'possible' AND (lost_item_id = $1 OR found_item_id = $2)
             RETURNING lost_item_id, found_item_id`,
    [lostId, foundId]
  );
  return rows;
}

/** Rejects every live match of a post, freeing the other posts. Returns their { lost_item_id, found_item_id }. */
export async function rejectMatchesForItem(itemId: number, db: Queryable = pool) {
  const { rows } = await db.query(
    `UPDATE matches SET status = 'rejected', decided_at = now()
       WHERE $1 IN (lost_item_id, found_item_id) AND status <> 'rejected'
       RETURNING lost_item_id, found_item_id`,
    [itemId]
  );
  return rows;
}
