"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import type { ActionState } from "@/lib/action";
import { localDate } from "@/lib/utils";

/** Müşteri teklifi bağlantıdan onaylar veya reddeder (giriş gerekmez, token ile) */
export async function respondOffer(token: string, decision: "approved" | "rejected", _: ActionState, fd: FormData): Promise<ActionState> {
  const [o] = await db.select().from(schema.offers).where(eq(schema.offers.publicToken, token));
  if (!o || o.deletedAt) return { error: "Teklif bulunamadı." };
  if (o.status === "approved" || o.status === "rejected") return { error: "Bu teklif için zaten yanıt verilmiş." };
  if (o.validUntil < localDate()) return { error: "Teklifin geçerlilik süresi dolmuş. Lütfen bizimle iletişime geçin." };
  const name = String(fd.get("name") ?? "").trim();
  const note = String(fd.get("note") ?? "").trim() || null;
  if (!name) return { error: "Lütfen adınızı ve soyadınızı yazın.", fieldErrors: { name: ["Zorunlu"] } };
  if (decision === "rejected" && !note) return { error: "Lütfen ret gerekçesini yazın.", fieldErrors: { note: ["Zorunlu"] } };
  await db.update(schema.offers).set({ status: decision, decidedAt: new Date(), decisionNote: note }).where(eq(schema.offers.id, o.id));
  await audit({ tenantId: o.tenantId, entityType: "offer", entityId: o.id, action: decision, actorType: "customer", actorLabel: name, meta: { note } });
  if (o.preparedBy) await db.insert(schema.notifications).values({
    tenantId: o.tenantId, userId: o.preparedBy, type: `offer_${decision}`,
    title: `${o.no} numaralı teklif ${decision === "approved" ? "onaylandı" : "reddedildi"}`,
    body: `${name}${note ? `: ${note}` : ""}`, url: `/admin/offers/${o.id}`,
  });
  revalidatePath(`/o/${token}`);
  return { ok: true, message: decision === "approved" ? "Teklif onaylandı. Teşekkür ederiz!" : "Yanıtınız iletildi." };
}
