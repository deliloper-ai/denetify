import { tumunuOkundu } from "@/lib/bildirim";
import { J, bildirimKullanici } from "../_ortak";

export async function POST() {
  const u = await bildirimKullanici();
  if (!u) return J({ status: "error", message: "Oturum süresi doldu." }, 401);
  await tumunuOkundu(u);
  return J({ status: "success" });
}
