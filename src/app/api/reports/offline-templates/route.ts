import { apiUser } from "@/lib/api-auth";
import { offlineTemplates } from "@/lib/offline/api";
export async function GET(req: Request) { const { u, r } = await apiUser(); return u ? offlineTemplates(u, req) : r; }
