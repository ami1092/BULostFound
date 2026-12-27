// SQL pieces shared by several queries. In all of them, i = the post.

/** True while the post has a possible or confirmed match, which locks editing. */
export const LOCKED = `EXISTS (
  SELECT 1 FROM matches m
  WHERE i.id IN (m.lost_item_id, m.found_item_id) AND m.status IN ('possible', 'confirmed')
)`;

export const ITEM_COLUMNS = `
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
export const POST_STATUS = `CASE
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
export const STUDENT_MATCHES = `COALESCE((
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
