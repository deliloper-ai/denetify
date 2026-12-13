/* Yardım merkezi makaleleri (orijinal /api/help/articles içeriği, 251 makale). Tekrar çalıştırılabilir: id üzerinden günceller. */
import { config } from "dotenv";
config({ path: ".env.local" });
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";

type M = { id: number; slug: string; category: string; title: string; content: string; tags: string[]; order: number; is_active: boolean; created_at: string; updated_at: string };
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema, casing: "snake_case" });

async function main() {
  const list: M[] = JSON.parse(readFileSync(new URL("../src/db/veri/yardim-makaleleri.json", import.meta.url), "utf8"));
  for (const m of list) {
    const v = { id: m.id, tenantId: null, slug: m.slug, category: m.category, title: m.title, bodyMd: m.content, tags: m.tags ?? [], isPublished: m.is_active, sortOrder: m.order, createdAt: new Date(m.created_at), updatedAt: new Date(m.updated_at) };
    const { id: _id, ...guncel } = v; void _id;
    await db.insert(schema.helpArticles).overridingSystemValue().values(v).onConflictDoUpdate({ target: schema.helpArticles.id, set: guncel });
  }
  await db.execute(sql`select setval(pg_get_serial_sequence('help_articles','id'), (select max(id) from help_articles))`);
  console.log(`${list.length} yardım makalesi yüklendi.`);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
