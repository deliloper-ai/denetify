import { apiUser } from "@/lib/api-auth";
import { senkron } from "@/lib/offline/eylem";
export async function POST(req: Request) { const { u, r } = await apiUser(); return u ? senkron(u, req) : r; }
