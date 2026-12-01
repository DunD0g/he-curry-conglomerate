import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { attachDatabasePool } from "@vercel/functions";
import * as schema from "./schema";

let _pool: Pool | null = null;
let _db: NodePgDatabase<typeof schema> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (_db) return _db;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  _pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10000,
    ssl: connectionString.includes("localhost")
      ? undefined
      : { rejectUnauthorized: false },
  });

  // Neon + Vercel Fluid Compute recommended pool lifecycle management
  try {
    attachDatabasePool(_pool);
  } catch {
    // Safe no-op outside Vercel Fluid runtime
  }

  _db = drizzle(_pool, { schema });
  return _db;
}

export { schema };
