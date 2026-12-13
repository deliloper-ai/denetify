import { apiUser } from "@/lib/api-auth";
import { raporGetir } from "@/lib/rapor-form-api";

/** Orijinal GET /api/reports/{id} : {status, data, resolved_defaults, devices, documentations} */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await apiUser("reports.view", "reports.view_own", "reports.view_pending", "reports.create");
  return "r" in a ? a.r : raporGetir(a.u, Number((await ctx.params).id));
}
