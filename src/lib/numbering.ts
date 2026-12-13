import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

const PREFIX = { offer: "D", work_order: "IE", report: "M" } as const;
export type SeqKind = keyof typeof PREFIX;

/** Atomik sayaç: D.26.00001 */
export async function nextNumber(tenantId: number, kind: SeqKind, at = new Date()): Promise<string> {
  const year = at.getFullYear() % 100;
  const res = await db.execute<{ last: number }>(sql`
    insert into number_sequences (tenant_id, kind, year, last) values (${tenantId}, ${kind}, ${year}, 1)
    on conflict (tenant_id, kind, year) do update set last = number_sequences.last + 1
    returning last`);
  const n = res.rows[0].last;
  return `${PREFIX[kind]}.${String(year).padStart(2, "0")}.${String(n).padStart(5, "0")}`;
}
