/** Örnek rapor taslakları (yerel test/demosu için): npx tsx scripts/seed-demo-templates.ts [tenantSlug] */
import { config } from "dotenv";
config({ path: ".env.local" });
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { DEFAULT_DESIGN, type Question, type TemplateSchema } from "../src/lib/report-template/types";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema, casing: "snake_case" });
let n = 0;
const q = (text: string, type: Question["type"], extra: Partial<Question> = {}): Question => ({ id: `q${++n}`, text, type, ...extra });
const opts = (...o: string[]) => ({ options: o, printOnlySelected: true });
const R = ["Uygun", "Uygun Değil", "Uygulaması Yok", "Görülemedi", "Diğer"];

const topraklama: TemplateSchema = { sections: [
  { id: "s1", title: "FİRMA / EKİPMAN / ETİKET VE DETAY BİLGİLERİ", kind: "questions", categories: [{ id: "c1", layout: "list", perRow: 2, answerPlacement: "inline", questions: [
    q("Enerji sağlayan kuruluş", "short_text", { required: true }),
    q("Şebeke gerilimi", "choice", opts("400 V", "380 V", "230 V")),
    q("Tek hat şeması", "choice", opts("VAR", "YOK")),
    q("Topraklayıcı tipi", "choice", opts("Ring", "Derin", "Yüzeysel", "Temel", "Belirlenemedi")),
    q("Yapı cinsi", "short_text"), q("Son kontrol tarihi", "short_text"),
    q("Hava durumu", "short_text"), q("Sıcaklık", "number", { unit: "°C" }),
    q("Şebeke tipi", "choice", opts("TT", "IT", "TN-S", "TN-C-S", "TN-C")),
    q("Proje var mı?", "choice", opts("VAR", "YOK")),
    q("Kontrol nedeni", "choice", opts("Periyodik", "İlk")), q("Kullanım amacı", "short_text"),
    q("Dolaylı dokunmaya karşı koruma önlemi", "choice", opts("Otomatik açma", "Çift yalıtım", "Elektriksel ayırma", "İletken olmayan ortam")),
    q("Zemin nem durumu", "choice", opts("KURU", "ISLAK", "NEMLİ")),
  ] }] },
  { id: "s2", title: "TESPİT EDİLEN BİLGİLER", kind: "questions", categories: [{ id: "c2", layout: "list", perRow: 1, answerPlacement: "inline", questions: [
    q("Kapsamlı değişiklik yapılmış mı?", "choice", opts("Evet", "Hayır")), q("Önceki etiket bilgisi", "short_text"), q("Pano tanımı", "short_text", { presetAnswer: "Ana dağıtım panosu" }),
  ] }] },
  { id: "s3", title: "KONTROL KRİTERLERİ", kind: "questions", categories: [{ id: "c3", layout: "list", perRow: 2, answerPlacement: "inline", questions: [
    q("Ölçüm metodu", "choice", { options: ["Çevrim empedansı", "3 uçlu", "Klamp"], multiple: true }),
    q("Pano topraklama bağlantıları", "pass_fail", { failSeverity: "major", presetFailNotes: ["Bağlantı gevşek", "Koruma iletkeni yok"] }),
    q("Koruma iletkeni sürekliliği", "pass_fail", { failSeverity: "major" }),
    q("Pano etiketlemesi", "pass_fail", { failSeverity: "minor", presetFailNotes: ["Etiket eksik"] }),
  ] }] },
  { id: "s4", title: "SON TÜKETİM NOKTALARINDA KORUMA", kind: "questions", categories: [{ id: "c4", layout: "table", perRow: 1, answerPlacement: "inline", questions: [
    q("Hat / devre", "short_text"), q("In", "number", { unit: "A" }), q("Eğri tipi", "choice", opts("B", "C", "D")), q("Ia", "number", { unit: "A" }),
    q("Ik1", "number", { unit: "A" }), q("Zs", "number", { unit: "Ω" }), q("RCD IΔ", "number", { unit: "mA" }), q("TΔ", "number", { unit: "ms" }),
    q("Sonuç", "pass_fail", { options: R, failSeverity: "major" }),
  ] }] },
  { id: "s5", title: "FOTOĞRAFLAR", kind: "image", categories: [] },
  { id: "s6", title: "NOTLAR", kind: "text", defaultHtml: "<p>Ölçümler TS HD 60364-6 standardına göre yapılmıştır.</p>", categories: [] },
] };

n = 100;
const forklift: TemplateSchema = { sections: [
  { id: "f1", title: "EKİPMAN BİLGİLERİ", kind: "questions", categories: [{ id: "fc1", layout: "list", perRow: 2, answerPlacement: "inline", questions: [
    q("Marka", "short_text", { required: true }), q("Model", "short_text"), q("İmal yılı", "number"), q("Kapasite", "number", { unit: "kg", required: true }),
    q("Kaldırma yüksekliği", "number", { unit: "mm" }), q("Yakıt tipi", "choice", opts("Dizel", "LPG", "Elektrikli")),
  ] }] },
  { id: "f2", title: "GÖZ İLE KONTROLLER", kind: "questions", categories: [{ id: "fc2", layout: "list", perRow: 2, answerPlacement: "inline", questions: [
    q("Çatal ve çatal taşıyıcı", "pass_fail", { failSeverity: "major" }), q("Zincirler", "pass_fail", { failSeverity: "major" }),
    q("Fren sistemi", "pass_fail", { failSeverity: "major" }), q("Sesli ve ışıklı ikaz", "pass_fail", { failSeverity: "minor" }),
    q("Lastikler", "pass_fail", { failSeverity: "minor" }), q("Hidrolik kaçak", "pass_fail", { failSeverity: "major" }),
  ] }] },
  { id: "f3", title: "YÜK DENEYİ", kind: "questions", categories: [{ id: "fc3", layout: "list", perRow: 3, answerPlacement: "stacked", questions: [
    q("Deney yükü", "number", { unit: "kg" }), q("Bekleme süresi", "number", { unit: "dk" }), q("Deney sonucu", "pass_fail", { failSeverity: "major" }),
  ] }] },
] };

async function main() {
  const slug = process.argv[2] ?? process.env.DEFAULT_TENANT ?? "demo";
  const [t] = await db.select().from(schema.tenants).where(eq(schema.tenants.slug, slug));
  if (!t) throw new Error(`Kiracı yok: ${slug}`);
  for (const [name, tpl, product, formNo] of [["Alçak Gerilim Topraklama Ölçümü", topraklama, "Topraklama", "FR.01"], ["Forklift Periyodik Kontrol", forklift, "Forklift", "FR.02"]] as const) {
    const [ex] = await db.select().from(schema.reportTemplates).where(and(eq(schema.reportTemplates.tenantId, t.id), eq(schema.reportTemplates.name, name), isNull(schema.reportTemplates.deletedAt)));
    if (ex) { console.log("var:", name); continue; }
    const [row] = await db.insert(schema.reportTemplates).values({ tenantId: t.id, name, formNo, controlFormNo: formNo.replace("FR", "KF"), draftSchema: tpl, draftDesign: DEFAULT_DESIGN }).returning();
    const [v] = await db.insert(schema.reportTemplateVersions).values({ tenantId: t.id, templateId: row.id, version: 1, schema: tpl, design: DEFAULT_DESIGN }).returning();
    await db.update(schema.reportTemplates).set({ currentVersionId: v.id }).where(eq(schema.reportTemplates.id, row.id));
    const prods = await db.select().from(schema.products).where(eq(schema.products.tenantId, t.id));
    for (const p of prods.filter((p) => p.serviceName.includes(product) && !p.defaultReportTemplateId))
      await db.update(schema.products).set({ defaultReportTemplateId: row.id }).where(eq(schema.products.id, p.id));
    console.log("eklendi:", name);
  }
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
