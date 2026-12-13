import { getCurrentUser } from "@/lib/auth/session";

/** Orijinal GET /api/users/import-template → personel-iceaktar-sablon.xlsx */
export async function GET() {
  const u = await getCurrentUser();
  if (!u || !u.can("users.import")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const { importTemplate } = await import("@/lib/staff-import");
  const buf = await importTemplate({ id: u.id, tenantId: u.tenantId, canDepartments: u.can("departments.view") });
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="personel-iceaktar-sablon.xlsx"',
    },
  });
}
