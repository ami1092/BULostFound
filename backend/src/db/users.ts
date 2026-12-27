import { pool, Queryable } from "./pool";

export async function isAdmin(userId: string, db: Queryable = pool): Promise<boolean> {
  const { rows } = await db.query("SELECT role FROM users WHERE id = $1", [userId]);
  return rows[0]?.role === "admin";
}

/** The account, with the status of its latest admin request. Undefined if there is no such user. */
export async function getAccount(userId: string, db: Queryable = pool) {
  const { rows } = await db.query(
    `SELECT u.id, u.email, u.role, u.created_at,
            (SELECT r.status FROM admin_requests r WHERE r.user_id = u.id ORDER BY r.id DESC LIMIT 1) AS admin_request
     FROM users u WHERE u.id = $1`,
    [userId]
  );
  return rows[0];
}

export async function listUsers(db: Queryable = pool) {
  const { rows } = await db.query("SELECT * FROM users ORDER BY created_at DESC");
  return rows;
}

export async function makeAdmin(userId: string, db: Queryable = pool) {
  await db.query("UPDATE users SET role = 'admin' WHERE id = $1", [userId]);
}

/** Makes the account with this (lowercased) email an admin. Returns its { id }, or undefined if there is none. */
export async function makeAdminByEmail(email: string, db: Queryable = pool) {
  const { rows } = await db.query(
    "UPDATE users SET role = 'admin' WHERE lower(email) = $1 RETURNING id",
    [email]
  );
  return rows[0];
}
