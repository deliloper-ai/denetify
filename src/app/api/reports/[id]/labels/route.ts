import { getCurrentUser } from "@/lib/auth/session";
import { assignLabel, detachLabel, reportLabels } from "@/app/(app)/admin/reports/actions";

/** Orijinal GET /api/reports/{id}/labels → {data:[{id, code}]} */
export async function GET(_: Request, ctx: RouteContext<"/api/reports/[id]/labels">) {
  const u = await getCurrentUser();
  if (!u || !(u.can("reports.create") || u.can("reports.update") || u.can("reports.view"))) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return Response.json({ data: await reportLabels(Number((await ctx.params).id)) });
}

/** Orijinal: POST /api/reports/{id}/labels {value, replace?, allow_multiple?} → rapora karekod bağla */
export async function POST(req: Request, ctx: RouteContext<"/api/reports/[id]/labels">) {
  const u = await getCurrentUser();
  if (!u || !(u.can("reports.create") || u.can("reports.update"))) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { value?: string; replace?: boolean; allow_multiple?: boolean };
  const r = await assignLabel(Number((await ctx.params).id), String(b.value ?? ""), b.replace ? "replace" : b.allow_multiple ? "add" : null);
  if ("error" in r && r.error) return Response.json({ message: r.error, code: "code" in r ? r.code : undefined, existing: "existing" in r ? r.existing : undefined }, { status: 422 });
  return Response.json({ message: r.message });
}

/** Orijinal DELETE /api/reports/{id}/labels {label_id} → karekod bağlantısını kaldır */
export async function DELETE(req: Request, ctx: RouteContext<"/api/reports/[id]/labels">) {
  const u = await getCurrentUser();
  if (!u || !(u.can("reports.create") || u.can("reports.update"))) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { label_id?: number };
  const r = await detachLabel(Number((await ctx.params).id), Number(b.label_id));
  return r.error ? Response.json({ message: r.error }, { status: 422 }) : Response.json({ message: r.message });
}
