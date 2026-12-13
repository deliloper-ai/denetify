import type { LoadedReport } from "@/lib/reports";
import type { Answers } from "@/lib/report-template/evaluate";

/* Orijinal "resolved_defaults": rapor cevaplarında saklanan %tablo.alan% yer tutucuları
   gösterim/PDF anında bu sözlükle çözülür; sözlükte olmayan anahtar boş yazılır (orijinalde de boş basılıyor). */

const ist = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  .formatToParts(d).map((x) => [x.type, x.value]));
const gun = (d?: Date | string | null) => {
  if (!d) return "";
  if (typeof d === "string") return d.slice(0, 10).split("-").reverse().join(".");
  const p = ist(d); return `${p.day}.${p.month}.${p.year}`;
};
const saat = (d?: Date | null) => { if (!d) return ""; const p = ist(d); return `${p.hour}:${p.minute}`; };
const s = (v: unknown) => (v == null ? "" : String(v));

export function yerTutucuSozlugu(d: LoadedReport): Record<string, string> {
  const r = d.r, c = d.company, w = d.wo;
  const bas = r.inspectionAt ?? null;
  const bit = r.inspectionEndAt ?? (bas ? new Date(bas.getTime() + (d.durationMin ?? 60) * 60000) : null);
  const raporTarihi = gun(r.reportDate);
  const cihaz = d.devices[0];
  const v: Record<string, string> = {
    "work_order_reports.report_number": r.no,
    "work_order_reports.created_at": gun(r.createdAt),
    "work_order_reports.report_date": raporTarihi,
    "work_order_reports.inspection_date": gun(bas),
    "work_order_reports.next_inspection_date": gun(r.nextInspectionDate),
    "work_order_reports.start_time": saat(bas),
    "work_order_reports.end_time": saat(bit),
    "work_order_reports.contract_id": s(d.contractNo),
    "work_order_reports.service_name": d.product,
    "work_order_reports.service_code": "",
    "work_orders.number": w.no,
    "work_orders.date": gun(w.openedOn),
    "work_orders.inspection_address": s(w.inspectionAddress),
    "companies.name": c.name,
    "companies.trade_name": s((c as { tradeName?: string | null }).tradeName ?? c.name),
    "companies.address": s(c.address),
    "companies.phone": s(c.phone),
    "companies.email": s(c.email),
    "companies.tax_number": s(c.taxNumber),
    "companies.tax_office": s(c.taxOffice),
    "companies.sgk_registration_no": s(c.sgkNo),
    "companies.city": s(c.city),
    "companies.district": s(c.district),
    "companies.website": s(c.website),
    "assigned_users.name": s(d.assignee?.name),
    "approvers.name": s(d.approver?.name),
    "devices.name": s(cihaz?.name),
    "devices.model": s(cihaz?.model),
    "devices.serial_number": s(cihaz?.serial),
    "documentations.name": s(d.docs[0]?.name),
    firma_ad: c.name, firma_adi: c.name, firma_adres: s(c.address), firma_telefon: s(c.phone), firma_email: s(c.email),
    firma_vergi_no: s(c.taxNumber), firma_sgk_no: s(c.sgkNo),
    rapor_taslak_adi: s(d.template?.name), personel_adi: s(d.assignee?.name), bakanlik_kayit_no: s(d.assignee?.regNo),
    rapor_tarihi: raporTarihi, rapor_no: r.no, ekipman_no: s(r.equipmentSerial),
    muayene_baslangic_tarihi: bas ? `${gun(bas)} ${saat(bas)}` : "", muayene_bitis_tarihi: bit ? `${gun(bit)} ${saat(bit)}` : "",
    muayene_baslangic: saat(bas), muayene_bitis: saat(bit), sozlesme_no: s(d.contractNo),
    cihaz_adi: s(cihaz?.name), cihaz_seri_no: s(cihaz?.serial), device_name: s(cihaz?.name), device_serial: s(cihaz?.serial),
    documentation_name: s(d.docs[0]?.name),
  };
  return v;
}

const YT = /%([a-z_]+(?:\.[a-z_]+)?)%/g;
function coz(x: unknown, v: Record<string, string>): unknown {
  if (typeof x === "string") return x.includes("%") ? x.replace(YT, (_, k: string) => v[k] ?? "") : x;
  if (Array.isArray(x)) return x.map((y) => coz(y, v));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, coz(y, v)]));
  return x;
}

/** Rapor cevaplarındaki yer tutucuları çözer (tablo satırları dahil); saklanan veri değişmez */
export function cozulmusCevaplar(d: LoadedReport): Answers {
  return coz(d.r.answers ?? {}, yerTutucuSozlugu(d)) as Answers;
}
