import { apiUser } from "@/lib/api-auth";
import { autofillSources } from "@/lib/offline/api";
export async function GET(req: Request) { const { u, r } = await apiUser(); return u ? autofillSources(u, req) : r; }
