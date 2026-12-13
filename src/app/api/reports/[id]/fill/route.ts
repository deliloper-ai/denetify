import { apiUser } from "@/lib/api-auth";
import { doldur } from "@/lib/rapor-form-api";

/** Orijinal PUT /api/reports/{id}/fill : taslak kaydet / tamamla */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await apiUser("reports.create", "reports.update");
  return "r" in a ? a.r : doldur(a.u, Number((await ctx.params).id), req);
}
