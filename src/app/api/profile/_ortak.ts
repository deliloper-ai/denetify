import { getCurrentUser } from "@/lib/auth/session";

export const J = (json: unknown, status = 200) => Response.json(json, { status });
export async function profilKullanici() {
  const u = await getCurrentUser();
  return u ? { id: u.id, tenantId: u.tenantId, email: u.email ?? "" } : null;
}
export const yok = () => J({ success: false, message: "Oturum süresi doldu." }, 401);
export const govde = async (req: Request) => (await req.json().catch(() => ({}))) as Record<string, string & boolean>;
