/**
 * Rapor taslağı veri modeli.
 * Taslak = Bölüm[] → Kategori (alt başlık)[] → Soru[]
 * Raporun cevapları `answers[questionId]` olarak saklanır; tablo kategorilerinde satır dizisi.
 */

export type AnswerType =
  | "short_text"   // Kısa yazı
  | "choice"       // Seçeneklerden seç
  | "pass_fail"    // Uygun / Uygun değil
  | "long_text"    // Uzun açıklama (zengin metin)
  | "number";      // Sayı / ölçüm

export type Align = "left" | "center" | "right";

export interface Question {
  id: string;
  text: string;
  type: AnswerType;
  hint?: string;                 // personele ipucu
  presetAnswer?: string;         // hazır cevap, ör. "%companies.name%"
  unit?: string;                 // bar, mm, °C …
  required?: boolean;            // boş bırakılamaz
  questionAlign?: Align;
  answerAlign?: Align;
  hideInPrint?: boolean;         // basılı raporda gizle
  // choice
  options?: string[];
  multiple?: boolean;
  printOnlySelected?: boolean;
  // pass_fail
  failSeverity?: "minor" | "major"; // Hafif / Ağır
  presetFailNotes?: string[];       // hazır açıklamalar
  // Excel bağlantısı (ya gönder ya al)
  excel?: { mode: "send" | "receive"; cell: string; editable?: boolean };
}

export interface Category {
  id: string;
  title?: string;
  description?: string;
  layout: "list" | "table";        // soru listesi | tablo (sorular sütun, satır eklenir)
  perRow: number;                  // yan yana kaç soru (1-12)
  answerPlacement: "inline" | "stacked"; // yan yana | alt alta
  hidden?: boolean;
  questions: Question[];
}

export type SectionKind = "questions" | "image" | "text";

export interface Section {
  id: string;
  title: string;
  kind: SectionKind;               // Denetim soruları | Görsel/Fotoğraf | Not/Metin
  newPage?: boolean;               // yeni sayfadan başlat
  hidden?: boolean;
  defaultHtml?: string;            // text bölümünün varsayılan içeriği
  categories: Category[];
}

export interface TemplateSchema {
  sections: Section[];
}

export const RESULT_LABELS = ["Uygun", "Uygun Değil", "Uygulaması Yok", "Görülemedi", "Diğer"] as const;

/** PDF tasarım ayarları (tema, üst bilgi düzeni, metinler, renkler) */
export interface TemplateDesign {
  theme?: string;
  headerLayout: number;            // 1-21
  headerFont: string;
  bodyFont: string;
  titleFontSize: number;
  subtitleFontSize: number;
  labelFontSize: number;
  answerFontSize: number;
  titleAlign: Align;
  subtitleAlign: Align;
  labelAlign: Align;
  answerAlign: Align;
  borderWidth: number;
  cellPadding: "tight" | "normal" | "wide" | "xwide";
  colors: {
    sectionBg: string;
    sectionText: string;
    resultSuitable: string;
    resultConditional: string;
    resultUnsuitable: string;
    defectNumber: string;
    naCellBg: string;
    naCellText: string;
    badgeEsign: string;
    badgeApproved: string;
    badgePending: string;
  };
  texts: {
    defectsTitle: string;
    resultTitle: string;
    approvalTitle: string;
    inspectorColumn: string;
    approverColumn: string;
    qrColumn: string;
    nameRow: string;
    regNoRow: string;
    diplomaRow: string;
    signatureRow: string;
    badgeEsigned: string;
    badgeApproved: string;
    badgeInspectorSigned: string;
    badgeInspectorSignedSub: string;
    badgePending: string;
    mainItemRightTitle: string;
    validityText: string;
    noCopyText: string;
    unsignedCopyText: string;
    esignText: string;
    formNoLabel: string;
    controlFormNoLabel: string;
    footerText: string;
  };
  show: {
    address: boolean;
    phone: boolean;
    email: boolean;
    web: boolean;
    legend: boolean;
    hideDefectsIfNone: boolean;
  };
  pageNumberFormat: "page_x_of_y" | "x_of_y" | "page_x" | "none";
  logoScale: number;               // 0.5 - 1.8
  qrScale: number;                 // 0.6 - 1.4
}

export const DEFAULT_DESIGN: TemplateDesign = {
  theme: "corporate_navy",
  headerLayout: 1,
  headerFont: "Calibri",
  bodyFont: "Calibri",
  titleFontSize: 6,
  subtitleFontSize: 6,
  labelFontSize: 5.5,
  answerFontSize: 5.5,
  titleAlign: "center",
  subtitleAlign: "center",
  labelAlign: "left",
  answerAlign: "center",
  borderWidth: 0.5,
  cellPadding: "tight",
  colors: {
    sectionBg: "#1e3a5f",
    sectionText: "#ffffff",
    resultSuitable: "#15803d",
    resultConditional: "#b45309",
    resultUnsuitable: "#b91c1c",
    defectNumber: "#b91c1c",
    naCellBg: "#f3f4f6",
    naCellText: "#6b7280",
    badgeEsign: "#1d4ed8",
    badgeApproved: "#15803d",
    badgePending: "#b45309",
  },
  texts: {
    defectsTitle: "TESPİT EDİLEN KUSURLAR",
    resultTitle: "SONUÇ VE DEĞERLENDİRME",
    approvalTitle: "ONAY",
    inspectorColumn: "Muayene Personeli",
    approverColumn: "Yetkili Onayı",
    qrColumn: "Doğrulama",
    nameRow: "Adı Soyadı",
    regNoRow: "Kayıt No",
    diplomaRow: "Diploma",
    signatureRow: "İmza",
    badgeEsigned: "E-İMZALI",
    badgeApproved: "ONAYLI",
    badgeInspectorSigned: "MUAYENECİ İMZALI",
    badgeInspectorSignedSub: "Onaylayıcı onayı bekleniyor",
    badgePending: "ONAY BEKLİYOR",
    mainItemRightTitle: "Sonuç",
    validityText: "Bu rapor, muayene tarihindeki durumu yansıtır.",
    noCopyText: "Bu rapor {firma} izni olmadan kısmen çoğaltılamaz.",
    unsignedCopyText: "İmzasız nüshalar geçersizdir.",
    esignText: "Bu belge 5070 sayılı kanuna göre elektronik olarak imzalanmıştır.",
    formNoLabel: "Rapor Form No",
    controlFormNoLabel: "Kontrol Form No",
    footerText: "",
  },
  show: { address: true, phone: true, email: true, web: true, legend: true, hideDefectsIfNone: true },
  pageNumberFormat: "page_x_of_y",
  logoScale: 1,
  qrScale: 1,
};

export const EMPTY_SCHEMA: TemplateSchema = { sections: [] };

/** Eski/eksik kaydedilmiş tasarımı varsayılanlarla tamamlar */
export function mergeDesign(d?: Partial<TemplateDesign> | null): TemplateDesign {
  const x = d ?? {};
  return { ...DEFAULT_DESIGN, ...x, colors: { ...DEFAULT_DESIGN.colors, ...x.colors }, texts: { ...DEFAULT_DESIGN.texts, ...x.texts }, show: { ...DEFAULT_DESIGN.show, ...x.show } };
}
