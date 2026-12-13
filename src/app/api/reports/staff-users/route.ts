import { apiUser } from "@/lib/api-auth";
import { staffUsers } from "@/lib/offline/api";
export async function GET(req: Request) { const { u, r } = await apiUser(); return u ? staffUsers(u, req) : r; }
