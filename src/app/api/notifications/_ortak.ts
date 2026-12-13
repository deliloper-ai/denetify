import { getCurrentUser } from "@/lib/auth/session";

export const J = (json: unknown, status = 200) => Response.json(json, { status });
export async function bildirimKullanici() {
  const u = await getCurrentUser();
  return u ? { id: u.id, tenantId: u.tenantId } : null;
}
