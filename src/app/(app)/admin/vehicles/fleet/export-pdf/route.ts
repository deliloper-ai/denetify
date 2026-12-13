import { apiUser } from "@/lib/api-auth";
import { filoPdf } from "@/lib/vehicles";

/** Orijinal /admin/vehicles/fleet/export-pdf (yeni sekmede PDF) */
export async function GET() {
  const { u, r } = await apiUser("vehicles.export", "vehicles.view");
  if (!u) return r;
  return new Response(new Uint8Array(await filoPdf(u)), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="filo-yonetimi.pdf"' } });
}
