import "server-only";
import { getCurrentUser } from "@/lib/auth/session";

/** API uçları için oturum + yetki denetimi (orijinal 401/403 yanıtları) */
export async function apiUser(...perms: string[]) {
  const u = await getCurrentUser();
  if (!u) return { r: Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 }) };
  if (perms.length && !perms.some((p) => u.can(p))) return { r: Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 }) };
  return { u };
}
export const yanit = (x: { status: number; json: unknown }) => Response.json(x.json, { status: x.status });
export const sorgu = (req: Request) => Object.fromEntries(new URL(req.url).searchParams);
