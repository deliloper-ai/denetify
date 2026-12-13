import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export type CompanyProfile = {
  name: string; title: string; address: string; phone: string; email: string; web: string; taxOffice: string; taxNumber: string;
  accreditationNo: string; logoFileId: number | null;
};
export const DEFAULT_PROFILE: CompanyProfile = {
  name: "", title: "", address: "", phone: "", email: "", web: "", taxOffice: "", taxNumber: "", accreditationNo: "", logoFileId: null,
};

export async function getSetting<T>(tenantId: number, key: string, fallback: T): Promise<T> {
  const [r] = await db.select({ value: schema.settings.value }).from(schema.settings).where(and(eq(schema.settings.tenantId, tenantId), eq(schema.settings.key, key)));
  return r ? ({ ...(fallback as object), ...(r.value as object) } as T) : fallback;
}

export async function setSetting(tenantId: number, key: string, value: unknown, userId?: number) {
  await db.insert(schema.settings).values({ tenantId, key, value, updatedBy: userId })
    .onConflictDoUpdate({ target: [schema.settings.tenantId, schema.settings.key], set: { value, updatedBy: userId, updatedAt: new Date() } });
}

export async function companyProfile(tenantId: number) {
  const [t] = await db.select({ name: schema.tenants.name }).from(schema.tenants).where(eq(schema.tenants.id, tenantId));
  const p = await getSetting(tenantId, "company_profile", DEFAULT_PROFILE);
  return { ...p, name: p.name || t?.name || "" };
}
