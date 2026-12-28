import { pool } from "../database/pool.js";

export async function pingDatabase(): Promise<void> {
  await pool.query("SELECT 1");
}
