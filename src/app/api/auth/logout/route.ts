import { destroySession } from "@/lib/auth/session";
import { ayniKaynak, KAYNAK_HATASI } from "@/lib/auth/misafir-yanit";

export async function POST(req: Request) {
  if (!ayniKaynak(req)) return KAYNAK_HATASI;
  await destroySession();
  return Response.json({ success: true, message: "Çıkış yapıldı." });
}
