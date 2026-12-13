import { apiUser } from "@/lib/api-auth";
import * as A from "@/lib/hizli-etiket/api";
const yetki = () => apiUser("reports.labels");
export async function GET(req: Request) { const { u, r } = await yetki(); return u ? A.kutuphane(u, req) : r; }
export async function POST(req: Request) { const { u, r } = await yetki(); return u ? A.kutuphane(u, req) : r; }
