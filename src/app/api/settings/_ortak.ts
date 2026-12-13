import { getCurrentUser } from "@/lib/auth/session";

export const J = (json: unknown, status = 200) => Response.json(json, { status });
export async function ayarKullanici(perm = "settings.view") {
  const u = await getCurrentUser();
  if (!u) return { hata: J({ success: false, message: "Oturum süresi doldu." }, 401) };
  if (!u.can(perm)) return { hata: J({ success: false, message: "Bu işlem için yetkiniz yok." }, 403) };
  return { u: { id: u.id, tenantId: u.tenantId, name: u.name, can: u.can } };
}
