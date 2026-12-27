import { pool, Queryable } from "./pool";

/** A person's own history, worked out from the dates on their posts, matches and requests. */
export async function getActivity(userId: string, db: Queryable = pool) {
  const { rows } = await db.query(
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
    [userId]
  );
  return rows;
}
