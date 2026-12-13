import { apiUser } from "@/lib/api-auth";
import * as A from "@/lib/hizli-etiket/api";
const yetki = () => apiUser("reports.labels");
export async function GET(_req: Request, ctx: RouteContext<"/admin/reports/quick-label/gorsel/[hash]">) { const { u, r } = await yetki(); return u ? A.gorselGetir(u, (await ctx.params).hash) : r; }
