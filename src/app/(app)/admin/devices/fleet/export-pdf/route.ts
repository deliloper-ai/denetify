import { apiUser } from "@/lib/api-auth";
import { filoPdf } from "@/lib/devices";

/** Orijinal /admin/devices/fleet/export-pdf (yeni sekmede PDF) */
export async function GET() {
  const { u, r } = await apiUser("devices.fleet", "devices.view");
  if (!u) return r;
  return new Response(new Uint8Array(await filoPdf(u)), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="olay-takip.pdf"' } });
}
