import { apiUser } from "@/lib/api-auth";
import { offlineLabels } from "@/lib/offline/api";
export async function GET() { const { u, r } = await apiUser(); return u ? offlineLabels(u) : r; }
