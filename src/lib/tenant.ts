import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Host'tan kiracı slug'ı: "fc.ornek.com" → "fc", "demo.localhost:3000" → "demo" */
export function slugFromHost(host: string | null): string | null {
  if (!host) return null;
  const hostname = host.split(":")[0].toLowerCase();
  const root = (process.env.APP_ROOT_DOMAIN ?? "localhost").toLowerCase();
  if (hostname === root || hostname === "127.0.0.1") return null;
  if (hostname.endsWith("." + root)) {
    const sub = hostname.slice(0, -(root.length + 1));
    const slug = sub.split(".").pop() ?? null;
    return slug === "www" ? null : slug; // www.alanadi.com kök alan adıyla aynı
  }
  return null;
}

export const getTenant = cache(async () => {
  const h = await headers();
  const slug = slugFromHost(h.get("host")) ?? process.env.DEFAULT_TENANT ?? null;
  if (!slug) return null;
  const [t] = await db.select().from(schema.tenants).where(eq(schema.tenants.slug, slug)).limit(1);
  return t ?? null;
});

export async function requireTenant() {
  const t = await getTenant();
  if (!t) throw new Error("Kiracı bulunamadı");
  return t;
}
