import { apiUser } from "@/lib/api-auth";

/** Orijinal GET /api/reports/{id}/excel-model?motor= : canlı Excel hesap modeli.
    Yerel taslaklarda derlenmiş Excel modeli tutulmadığından model döndürülmez; form hesapsız çalışır (offline-data excel_models: {} ile aynı). */
export async function GET() {
  const a = await apiUser("reports.create", "reports.update");
  return "r" in a ? a.r : Response.json({ model: null });
}
