import type { TemplateDesign } from "./types";

export const INSPECTION_TYPES = {
  periodic: "Periyodik Kontrol", standard_audit: "Standart Denetim", isg_technical: "İSG Teknik", maintenance: "Bakım Kontrolü",
} as const;

export const THEMES: { key: string; label: string; colors: Partial<TemplateDesign["colors"]>; font?: string }[] = [
  { key: "corporate_navy", label: "Kurumsal lacivert", colors: { sectionBg: "#1e3a5f", sectionText: "#ffffff" } },
  { key: "plain_gray", label: "Sade gri", colors: { sectionBg: "#e5e7eb", sectionText: "#111827" } },
  { key: "dark_header", label: "Koyu başlık", colors: { sectionBg: "#111827", sectionText: "#ffffff" } },
  { key: "green", label: "Yeşil", colors: { sectionBg: "#166534", sectionText: "#ffffff" } },
  { key: "bordeaux", label: "Bordo resmî", colors: { sectionBg: "#7f1d1d", sectionText: "#ffffff" }, font: "Times New Roman" },
  { key: "industrial", label: "Endüstriyel", colors: { sectionBg: "#f59e0b", sectionText: "#111827" }, font: "Arial" },
];

export const HEADER_LAYOUTS = [
  "Klasik", "Başlık ortada", "Bantlı", "Kutulu", "Resmî form", "Künye bloklu", "Logo sağda", "İki sütun", "Kompakt", "Geniş logo",
  "Alt çizgili", "Çerçeveli", "Renkli bant", "Minimal", "Kurumsal", "Tablo başlık", "Logo ortada", "Sol şerit", "Çift çizgi", "Gölgeli", "Mühürlü",
];

export const FONTS = [
  "Calibri", "Arial", "Helvetica", "Verdana", "Tahoma", "Trebuchet MS", "Segoe UI", "Roboto", "Open Sans", "Lato",
  "Source Sans 3", "Inter", "Times New Roman", "Georgia", "Cambria", "Garamond",
];

export const PAGE_NUMBER_FORMATS = { page_x_of_y: "Sayfa 1 / 3", x_of_y: "1 / 3", page_x: "Sayfa 1", none: "Gösterme" } as const;
export const CELL_PADDINGS = { tight: "Sıkı", normal: "Normal", wide: "Geniş", xwide: "Çok geniş" } as const;
export const ANSWER_TYPES = { short_text: "Kısa yazı", choice: "Seçeneklerden seç", pass_fail: "Uygun / Uygun değil", long_text: "Uzun açıklama", number: "Sayı / ölçüm" } as const;
export const SECTION_KINDS = { questions: "Denetim Soruları", image: "Görsel / Fotoğraf Alanı", text: "Not / Metin Alanı" } as const;

/** Hazır cevaplarda kullanılabilecek değişkenler */
export const PRESET_VARS: { key: string; label: string }[] = [
  { key: "%companies.name%", label: "Firma adı" }, { key: "%companies.address%", label: "Firma adresi" }, { key: "%companies.tax_number%", label: "Vergi no" },
  { key: "%companies.sgk_no%", label: "SGK sicil no" }, { key: "%work_orders.no%", label: "İş emri no" }, { key: "%work_orders.inspection_address%", label: "Muayene adresi" },
  { key: "%reports.no%", label: "Rapor no" }, { key: "%users.name%", label: "Personel adı" }, { key: "%today%", label: "Bugünün tarihi" },
];

export const LIMITS = { sections: 100, questions: 250, perRow: 12 } as const;
