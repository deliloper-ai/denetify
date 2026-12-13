export const ISG_STATUS = {
  ongoing: "Devam Eden", pending_approval: "Onay Bekleyen", needs_update: "Güncellenmesi Gereken", duration_update_pending: "Süre Güncelleme Onayı",
  over_minimum: "Asgari Süreden Fazla", terminated: "Sonlandırılmış", past: "Geçmiş", cancelled: "İptal Edilen",
} as const;
export type IsgStatus = keyof typeof ISG_STATUS;
export const DANGER_CLASSES = ["Az Tehlikeli", "Tehlikeli", "Çok Tehlikeli"];

/** Excel başlıklarını alan adlarına eşler (resmi dosyada başlıklar değişebildiği için esnek) */
export const HEADER_MAP: [RegExp, string][] = [
  [/s[öo]zle[şs]me\s*(id|no|numaras)/i, "contractNo"], [/(unvan|firma\s*ad)/i, "companyTitle"], [/sgk/i, "sgkNo"], [/^\s*il\s*$|^il\b|şehir/i, "city"],
  [/[çc]al[ıi][şs]an/i, "workerCount"], [/tehlike/i, "dangerClass"], [/nace/i, "naceCode"], [/(personel|uzman|ad\s*soyad)/i, "personnelName"],
  [/(tc|t\.c\.|kimlik)/i, "personnelNationalId"], [/ba[şs]lang/i, "startDate"], [/biti[şs]/i, "endDate"], [/firma\s*onay/i, "companyApproved"],
  [/personel\s*onay/i, "personnelApproved"], [/durum/i, "status"],
];

export function statusFromText(t: string): IsgStatus {
  const s = t.toLocaleLowerCase("tr");
  if (s.includes("iptal")) return "cancelled";
  if (s.includes("sonland")) return "terminated";
  if (s.includes("geçmiş") || s.includes("gecmis")) return "past";
  if (s.includes("süre")) return "duration_update_pending";
  if (s.includes("güncellen")) return "needs_update";
  if (s.includes("onay")) return "pending_approval";
  if (s.includes("asgari")) return "over_minimum";
  return "ongoing";
}
