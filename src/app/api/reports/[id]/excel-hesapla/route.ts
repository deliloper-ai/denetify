import { apiUser } from "@/lib/api-auth";
import { excelHesapla } from "@/lib/offline/eylem";
export async function POST(req: Request, ctx: RouteContext<"/api/reports/[id]/excel-hesapla">) { void req; const { u, r } = await apiUser(); return u ? excelHesapla() : r; }
