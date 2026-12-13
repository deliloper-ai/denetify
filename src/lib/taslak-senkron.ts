import "server-only";
import { createHash } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { TemplateSchema } from "@/lib/report-template/types";

/* Rapor detayı "Taslaktan çek ve PDF oluştur" (orijinal /api/reports/{id}/sync-template[/preview]).
   Rapor, bağlı olduğu taslak sürümünden taslağın güncel sürümüne taşınır; cevaplar soru kimliğiyle eşleşir. */

type Yer = { bolum: string; alt_baslik: string; soru?: string };
type Konum = Yer & { tur: "soru" | "tablo"; secenekler?: string[]; hazir?: string };

function harita(s: TemplateSchema | null | undefined) {
  const sorular = new Map<string, Konum>(), altlar = new Map<string, Yer>();
  for (const b of s?.sections ?? []) for (const c of b.categories ?? []) {
    const alt = c.title || "";
    altlar.set(c.id, { bolum: b.title, alt_baslik: alt });
    if (c.layout === "table") sorular.set(c.id, { bolum: b.title, alt_baslik: alt, tur: "tablo" });
    for (const q of c.questions ?? []) {
      sorular.set(q.id, { bolum: b.title, alt_baslik: alt, soru: q.text, tur: "soru", secenekler: q.type === "choice" ? q.options : undefined, hazir: q.presetAnswer });
    }
  }
  return { sorular, altlar };
}

const ozet = (v: unknown) => {
  const t = Array.isArray(v) ? (v.every((x) => typeof x !== "object") ? v.join(", ") : `${v.length} satır`) : typeof v === "object" && v ? JSON.stringify(v) : String(v ?? "");
  const d = t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return d.length > 60 ? d.slice(0, 57) + "..." : d;
};
const dolu = (v: unknown) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);

export async function taslakFarki(tenantId: number, id: number) {
  const [r] = await db.select().from(schema.reports).where(and(eq(schema.reports.id, id), eq(schema.reports.tenantId, tenantId), isNull(schema.reports.deletedAt)));
  if (!r) return { hata: "Rapor bulunamadı.", kod: 404 } as const;
  if (r.isExternalPdf || !r.templateVersionId) return { hata: "Bu raporun bağlı bir rapor taslağı yok.", kod: 422 } as const;
  const [eski] = await db.select().from(schema.reportTemplateVersions).where(eq(schema.reportTemplateVersions.id, r.templateVersionId));
  const [tpl] = eski ? await db.select().from(schema.reportTemplates).where(eq(schema.reportTemplates.id, eski.templateId)) : [];
  const yeniId = tpl?.currentVersionId ?? r.templateVersionId;
  const [yeni] = await db.select().from(schema.reportTemplateVersions).where(eq(schema.reportTemplateVersions.id, yeniId));
  if (!eski || !yeni) return { hata: "Rapor taslağı bulunamadı.", kod: 422 } as const;

  const E = harita(eski.schema), Y = harita(yeni.schema);
  const cevap = (r.answers ?? {}) as Record<string, unknown>;
  const yeniCevap: Record<string, unknown> = {};
  let tasinan = 0, degismeyen = 0;
  const eslesmeyen: (Yer & { deger_ozeti: string; neden: string })[] = [];
  const uyarilar: (Yer & { deger_ozeti: string })[] = [];
  const varsayilan_doldurulan: (Yer & { deger_ozeti: string })[] = [];
  const varsayilan_guncellenen: (Yer & { deger_ozeti: string; eski_ozeti: string })[] = [];
  const yer = (k: Konum): Yer => ({ bolum: k.bolum, alt_baslik: k.alt_baslik, ...(k.soru ? { soru: k.soru } : {}) });

  for (const [k, v] of Object.entries(cevap)) {
    const e = E.sorular.get(k), y = Y.sorular.get(k);
    if (!e) { yeniCevap[k] = v; continue; } // taslakla ilgisiz iç alanlar korunur
    if (!y) { if (dolu(v)) eslesmeyen.push({ ...yer(e), deger_ozeti: ozet(v), neden: "soru taslakta yok" }); continue; }
    yeniCevap[k] = v;
    if (!dolu(v)) continue;
    if (e.bolum === y.bolum && e.alt_baslik === y.alt_baslik && e.soru === y.soru) degismeyen++; else tasinan++;
    if (y.secenekler && (Array.isArray(v) ? v : [v]).some((x) => typeof x === "string" && !y.secenekler!.includes(x))) uyarilar.push({ ...yer(y), deger_ozeti: ozet(v) });
  }
  for (const [k, y] of Y.sorular) {
    if (!y.hazir) continue;
    const e = E.sorular.get(k), v = cevap[k];
    if (!dolu(v)) { yeniCevap[k] = y.hazir; varsayilan_doldurulan.push({ ...yer(y), deger_ozeti: ozet(y.hazir) }); }
    else if (e?.hazir && e.hazir !== y.hazir && v === e.hazir) { yeniCevap[k] = y.hazir; varsayilan_guncellenen.push({ ...yer(y), eski_ozeti: ozet(v), deger_ozeti: ozet(y.hazir) }); }
  }
  const eklenen_alt_basliklar = [...Y.altlar].filter(([k]) => !E.altlar.has(k)).map(([, v]) => v);
  const kaldirilan_alt_basliklar = [...E.altlar].filter(([k]) => !Y.altlar.has(k)).map(([, v]) => v);
  const eklenen_sorular = [...Y.sorular].filter(([k, v]) => v.tur === "soru" && !E.sorular.has(k)).map(([, v]) => yer(v));
  const kaldirilan_sorular = [...E.sorular].filter(([k, v]) => v.tur === "soru" && !Y.sorular.has(k)).map(([, v]) => yer(v));
  const degisiklik_var = eski.id !== yeni.id || eslesmeyen.length + varsayilan_doldurulan.length + varsayilan_guncellenen.length > 0;
  const onizleme_ozeti = createHash("sha256").update(JSON.stringify([eski.id, yeni.id, cevap, r.updatedAt?.toISOString()])).digest("hex").slice(0, 32);
  return {
    r, yeniSurum: yeni.id, yeniCevap,
    veri: {
      degisiklik_var, onizleme_ozeti, tasinan, degismeyen, eslesmeyen_sayisi: eslesmeyen.length, eslesmeyen, uyarilar,
      varsayilan_doldurulan, varsayilan_guncellenen, eklenen_alt_basliklar, kaldirilan_alt_basliklar, eklenen_sorular, kaldirilan_sorular,
    },
  } as const;
}
