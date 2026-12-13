import { zilListesi } from "@/lib/bildirim";
import { J, bildirimKullanici } from "./_ortak";

/** Zil menüsü listesi + okunmamış sayısı */
export async function GET() {
  const u = await bildirimKullanici();
  if (!u) return J({ status: "error", message: "Oturum süresi doldu." }, 401);
  const z = await zilListesi(u);
  return J({ status: "success", data: z.bildirimler, unread_count: z.okunmamis });
}
