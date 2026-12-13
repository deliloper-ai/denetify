import { getCurrentUser } from "@/lib/auth/session";
import { fieldSurveyHtml, type FieldSurvey } from "@/lib/field-survey-pdf";
import { htmlToPdf, pdfResponse } from "@/lib/pdf";

const s = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => s(x, 200)).filter(Boolean).slice(0, 30) : []);

/** Orijinal: POST /api/field-surveys/pdf → satır içi PDF; kayıt tutulmaz */
export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  if (!u.can("field_surveys.create") && !u.can("field_surveys.view")) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const d: FieldSurvey = {
    company_name: s(b.company_name, 255), company_tax: s(b.company_tax, 255), company_address: s(b.company_address), company_phone: s(b.company_phone, 50),
    visit_address: s(b.visit_address), officials: list(b.officials), personnel: list(b.personnel), operations: s(b.operations, 5000), notes: s(b.notes, 5000),
    items: Array.isArray(b.items) ? b.items.slice(0, 50).map((i: { name?: unknown; note?: unknown }) => ({ name: s(i?.name, 255), note: s(i?.note, 255) })).filter((i) => i.name) : [],
  };
  if (!d.company_name) return Response.json({ message: "Firma ünvanı zorunlu.", errors: { company_name: ["Firma ünvanı zorunlu."] } }, { status: 422 });
  try { return pdfResponse(await htmlToPdf(await fieldSurveyHtml(u.tenantId, d)), "saha-gorev-formu.pdf", true); }
  catch (e) { console.error("Saha formu PDF hatası", e); return Response.json({ message: "PDF oluşturulamadı." }, { status: 500 }); }
}
