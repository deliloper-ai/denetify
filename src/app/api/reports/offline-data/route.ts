import { apiUser } from "@/lib/api-auth";
import { offlineData } from "@/lib/offline/api";
/** Orijinal GET /api/reports/offline-data?motor= */
export async function GET() { const { u, r } = await apiUser(); return u ? offlineData(u) : r; }
