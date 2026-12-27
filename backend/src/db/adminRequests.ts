import { pool, Queryable } from "./pool";

export async function listPendingAdminRequests(db: Queryable = pool) {
  const { rows } = await db.query(
    `SELECT r.id, r.created_at, u.email
     FROM admin_requests r JOIN users u ON u.id = r.user_id
     WHERE r.status = 'pending' ORDER BY r.id`
  );
  return rows;
}

/** Returns the number of rows added: 0 if the person already has a request waiting. */
export async function createAdminRequest(userId: string, db: Queryable = pool) {
  const { rowCount } = await db.query(
    "INSERT INTO admin_requests (user_id) VALUES ($1) ON CONFLICT (user_id) WHERE status = 'pending' DO NOTHING",
    [userId]
  );
  return rowCount;
}

/** Approves or denies a pending request. Returns its { user_id }, or undefined if it was already handled. */
export async function decidePendingAdminRequest(
  id: number,
  status: "approved" | "denied",
  reviewedBy: string,
  db: Queryable = pool
) {
  const { rows } = await db.query(
    `UPDATE admin_requests SET status = $2, reviewed_by = $3, reviewed_at = now()
         WHERE id = $1 AND status = 'pending' RETURNING user_id`,
    [id, status, reviewedBy]
  );
  return rows[0];
}

/** Approves this person's pending request, if they have one. */
export async function approvePendingAdminRequestFor(userId: string, reviewedBy: string, db: Queryable = pool) {
  await db.query(
    `UPDATE admin_requests SET status = 'approved', reviewed_by = $2, reviewed_at = now()
       WHERE user_id = $1 AND status = 'pending'`,
    [userId, reviewedBy]
  );
}
