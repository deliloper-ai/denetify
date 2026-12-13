import type { RteVariable } from "@/components/ui/rich-text";

export const DOC_VARS: RteVariable[] = [
  { key: "yetkili_kisi", label: "Yetkili Kişi" }, { key: "hazirlayan", label: "Hazırlayan" },
  { key: "teklif_no", label: "Teklif No" }, { key: "firma_adi", label: "Firma Adı" },
  { key: "teklif_tarihi", label: "Teklif Tarihi" }, { key: "gecerlilik_tarihi", label: "Geçerlilik Tarihi" },
  { key: "page_break", label: "Yeni sayfa" },
];
export const EMAIL_VARS: RteVariable[] = [
  { key: "yetkili_kisi", label: "Yetkili Kişi" }, { key: "firma_adi", label: "Firma Adı" }, { key: "teklif_no", label: "Teklif No" },
  { key: "hazirlayan", label: "Hazırlayan" }, { key: "teklif_link", label: "Teklif İndirme Linki" }, { key: "eposta_imzasi", label: "E-posta İmzası" },
];
export const RESPONSE_VARS: RteVariable[] = [{ key: "firma_adi", label: "Firma Adı" }, { key: "teklif_no", label: "Teklif No" }];
