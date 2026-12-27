import { Pool, PoolClient, QueryResult } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

/** Anything queries can run on: the pool, or the client inside a transaction. */
export type Queryable = {
  query: (text: string, values?: unknown[]) => Promise<QueryResult<any>>;
};

/** Runs several queries so that either all of them are saved or none are. */
export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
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
