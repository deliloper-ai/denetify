import { getCurrentUser } from "@/lib/auth/session";
import { OTURUM_YOK } from "@/lib/auth/misafir-yanit";

/** Çerez oturumu kayan süreli; yenilenecek ayrı bir belirteç yok. */
export async function POST() {
  if (!(await getCurrentUser())) return Response.json(OTURUM_YOK, { status: 401 });
  return Response.json({ success: true, message: "Oturum yenilendi." });
}
