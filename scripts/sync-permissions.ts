/** İzin kataloğunu (permission-catalog.ts) permissions tablosuna eşitler: ad, grup, sıra. Rol atamalarına dokunmaz. */
import { config } from "dotenv";
config({ path: ".env.local" });
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { ALL_PERMISSIONS } from "../src/lib/auth/permission-catalog";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema, casing: "snake_case" });
(async () => {
  await db.insert(schema.permissions).values(ALL_PERMISSIONS).onConflictDoUpdate({ target: schema.permissions.key, set: { name: sql`excluded.name`, groupKey: sql`excluded.group_key`, groupName: sql`excluded.group_name`, sort: sql`excluded.sort` } });
  console.log("ok", ALL_PERMISSIONS.length); await pool.end();
})();
