"use client";
/* eslint-disable @next/next/no-img-element -- logo önizlemesi data: URI */
/* eslint-disable react-hooks/refs -- onay penceresi söz (Promise) çözücüsü ref'te tutulur */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { DateInput } from "@/components/ui/flatpickr";
import { ZenginMetin, type ZmKontrol } from "@/components/ui/zengin-metin";
import * as T from "@/lib/tatil-metin";
import * as RP from "@/lib/renk-paleti";

/* Orijinal /admin/settings → settingsPage() (Alpine) ile aynı DOM, sınıf, metin ve davranış. */
type Ayar = { id: number; name: string; type: string; value: string | null; group: string; order: number; preview_url?: string | null };
type Gruplar = Record<string, Ayar[]>;

const GRUP: [string, string][] = [["company", "Firma Bilgileri"], ["logo", "Logo & Marka"], ["headquarters", "Lokasyon & Yakıt"], ["working_hours", "Çalışma Saatleri"],
  ["device_notifications", "Cihaz Bildirimleri"], ["vehicle_notifications", "Araç Bildirimleri"], ["reminders", "Takvim ve Hatırlatmalar"], ["offline_autofill", "Çevrimdışı Kopyalama"],
  ["field_survey", "Saha Görev Formu"], ["email", "E-posta"], ["leave", "İzin ve Tatiller"], ["security", "Güvenlik"], ["report_approval", "Rapor"]];
const GUNLER: [string, string][] = [["monday", "Pazartesi"], ["tuesday", "Salı"], ["wednesday", "Çarşamba"], ["thursday", "Perşembe"], ["friday", "Cuma"], ["saturday", "Cumartesi"], ["sunday", "Pazar"]];

const LABEL: Record<string, string> = {
  company_name: "Firma Adı", company_full_name: "Firma Tam Adı", company_address: "Firma Adresi", company_phone: "Telefon", company_email: "E-posta", company_website: "Web Sitesi",
  company_tax_office: "Vergi Dairesi", company_tax_number: "Vergi No / TCKN", company_logo: "Firma Logosu",
  security_2fa_required_staff: "Personel için iki adımlı doğrulama zorunlu", security_2fa_required_company: "Firma kullanıcıları için iki adımlı doğrulama zorunlu",
  rapor_ikinci_onay_zorunlu: "Raporlarda ikinci onay zorunlu (muayeneciden farklı personel)", rapor_revizyon_etiketi: "Revize edilen rapor numarasına RV-1, RV-2 eki eklensin",
  field_survey_doc_no: "Doküman No", field_survey_doc_published: "Yayın Tarihi", field_survey_doc_rev_no: "Revizyon No", field_survey_doc_rev_date: "Revizyon Tarihi",
  field_survey_title: "Form Başlığı", field_survey_subtitle: "Form Alt Başlığı", field_survey_accept_text: "Firma Kabul Beyanı (siyah şerit)", field_survey_declaration: "Düzenleyen Taahhüt Metni",
  field_survey_blank_rows: "Boş Hizmet Satırı Sayısı", turkak_logo: "TÜRKAK Logosu", turkak_status: "TÜRKAK Akreditasyonu Aktif",
  device_notify_inapp_enabled: "Uygulama İçi Bildirim", device_notify_email_enabled: "E-Posta Bildirimi", device_notify_to_assigned: "Cihaza Atanmış Kullanıcılara Gönder",
  device_notify_to_managers: "Atama Yoksa Yetkililere Gönder", device_notify_include_overdue: "Vadesi Geçmiş Cihazları da Bildir", device_notify_window_days: "Hatırlatma Penceresi (gün)",
  device_notify_window_calibration: "Kalibrasyon — Kaç Gün Kala", device_notify_window_verification: "Ara Doğrulama — Kaç Gün Kala", device_notify_window_maintenance: "Bakım — Kaç Gün Kala",
  device_notify_thresholds: "Hatırlatma Basamakları (gün)", device_notify_repeat_days: "Tekrar Aralığı (gün)",
  vehicle_notify_inapp_enabled: "Uygulama İçi Uyarı", vehicle_notify_email_enabled: "E-Posta Bildirimi", vehicle_notify_to_assigned: "Araca Atanmış Kullanıcılara Gönder",
  vehicle_notify_to_managers: "Filo Yetkililerine Gönder", vehicle_notify_include_overdue: "Vadesi Geçmiş Araçları da Bildir", vehicle_notify_window_days: "Hatırlatma Penceresi (gün)",
  vehicle_notify_window_inspection: "Muayene — Kaç Gün Kala", vehicle_notify_window_emission: "Egzoz Emisyon — Kaç Gün Kala", vehicle_notify_window_insurance: "Trafik Sigortası — Kaç Gün Kala",
  vehicle_notify_window_kasko: "Kasko — Kaç Gün Kala", vehicle_notify_thresholds: "Hatırlatma Basamakları (gün)", vehicle_notify_repeat_days: "Tekrar Aralığı (gün)",
  reminder_email_enabled: "E-posta Özeti", reminder_inapp_enabled: "Bildirim Zili", reminder_include_overdue: "Vadesi Geçmişleri de Bildir", reminder_repeat_days: "Tekrar Aralığı (gün)",
  reminder_offer_renewal_enabled: "Teklif Yenileme", reminder_offer_renewal_thresholds: "Teklif Yenileme — Basamaklar (gün)", reminder_offer_decision_enabled: "Karar Bekleyen Teklif",
  reminder_offer_decision_thresholds: "Karar Bekleyen Teklif — Basamaklar (gün)", reminder_work_order_due_enabled: "İş Emri Teslimi", reminder_work_order_due_thresholds: "İş Emri Teslimi — Basamaklar (gün)",
  reminder_next_inspection_enabled: "Sonraki Muayene", reminder_next_inspection_thresholds: "Sonraki Muayene — Basamaklar (gün)", reminder_report_pending_enabled: "Yazılacak Rapor",
  reminder_report_pending_thresholds: "Yazılacak Rapor — Basamaklar (gün)", takvim_varsayilan_katmanlar: "Takvimde Varsayılan Görünen Katmanlar", takvim_renk_etiketleri: "Takvim Renk Etiketleri",
  offline_autofill_enabled: "Çevrimdışı Kopyalama", leave_religious_holidays: "Bayram Günleri (Ramazan / Kurban)",
};
const HELP: Record<string, string> = {
  company_tax_office: "Firmanızın bağlı olduğu vergi dairesi (örn. Kadıköy Vergi Dairesi). Belgelerde firma künyesinde görünür.",
  company_tax_number: "Tüzel kişiler için 10 haneli vergi numarası, şahıs firmaları için 11 haneli TC kimlik numarası.",
  security_2fa_required_staff: "Açıldığında, 2FA kurmamış personel bir sonraki girişinde kurulum ekranına düşer ve kurmadan içeri giremez. Zaten oturumu açık olanlar da ilk istekte kuruluma yönlendirilir. Kurduktan sonra her girişte 6 haneli kod sorulur ve kullanıcı bunu kendisi kapatamaz.",
  rapor_ikinci_onay_zorunlu: "Açıkken (önerilen) onaylayıcı seçilmemiş rapor, muayenecinin tek onayıyla \"onaylandı\" olamaz; muayeneci raporda kendisinden farklı bir onaylayıcı seçer. Yalnız tek personelle çalışıyorsanız kapatın.",
  rapor_revizyon_etiketi: "Açıkken (varsayılan) revize edilen raporun numarası M.26.00042-RV1, -RV2 olur. Kapalıyken numara aynı kalır; revizyon sayısı yine PDF alt bilgisinde ve müşteri ekranında gösterilir.",
  security_2fa_required_company: "Aynısı firma yetkilileri (portal kullanıcıları) için. Firma tarafında destek yükü doğurabilir: telefonunu kaybeden yetkili siz sıfırlayana kadar giremez.",
  field_survey_doc_no: "Kalite sistemindeki form numarası (örn. F.31). Formun sağ üst künyesinde görünür.",
  field_survey_doc_published: "Formun ilk yayın tarihi (örn. 11.07.2016).",
  field_survey_doc_rev_no: "Revizyon numarası. İlk yayında 0’dır, her değişiklikte artırılır.",
  field_survey_doc_rev_date: "Son revizyonun tarihi. Hiç revize edilmediyse boş bırakın.",
  field_survey_title: "Formun ortadaki büyük başlığı.",
  field_survey_subtitle: "Başlığın altındaki küçük açıklama. Boş bırakılırsa basılmaz.",
  field_survey_accept_text: "İmza satırının hemen üstündeki SİYAH ŞERİTTE çıkar; firmanın neyi kabul ettiğini söyler. Tutanağın hukuken anlamlı kısmıdır — boş bırakılırsa şerit hiç basılmaz.",
  field_survey_declaration: "Formun altında, kaşe alanının solunda çıkan taahhüdümüz. %FIRMA% yazdığınız yere firma ünvanınız otomatik gelir.",
  field_survey_blank_rows: "Hizmet tablosunda elle doldurulmak üzere bırakılacak boş satır sayısı (0–20). Form TEK SAYFA kalmalı; büyük değer taşmaya yol açar.",
  device_notify_inapp_enabled: "Bildirim zilinde görünen uygulama içi uyarılar (günlük 08:00).",
  device_notify_email_enabled: "Vadeleri tek bir tabloda toplayan e-posta (günlük 08:30).",
  device_notify_to_assigned: "Cihaz kartında atanmış kişi(ler) varsa bildirim onlara gider.",
  device_notify_to_managers: "Cihaza kimse atanmamışsa \"Cihaz Güncelle\" yetkisi olanlara gider.",
  device_notify_include_overdue: "Kapatılırsa yalnız yaklaşan vadeler bildirilir, gecikmişler sessiz kalır.",
  device_notify_window_days: "Genel pencere. Yalnız tür ayarı 0 yazılırsa bu değer kullanılır.",
  device_notify_window_calibration: "Kalibrasyon vadesine kaç gün kalınca bildirim başlasın. Akredite laboratuvar randevusu ve sertifika dönüşü için önerilen: 60 gün. 0 = genel pencereyi kullan.",
  device_notify_window_verification: "Ara doğrulama vadesine kaç gün kalınca bildirim başlasın. Kurum içinde yapıldığı için önerilen: 30 gün. 0 = genel pencereyi kullan.",
  device_notify_window_maintenance: "Bakım vadesine kaç gün kalınca bildirim başlasın. Önerilen: 15 gün. 0 = genel pencereyi kullan.",
  device_notify_thresholds: "Vadeye kaç gün kalınca AYRI bir hatırlatma çıksın. Virgülle ayırın, örn: 1,7,15,30. Cihaz periyodunun kendi \"hatırlatma günü\" değeri varsa pencerede o öncelikli.",
  device_notify_repeat_days: "Aynı vade için aynı kişiye yeniden bildirim yapılmadan önce beklenecek gün.",
  vehicle_notify_inapp_enabled: "Bildirim zilindeki \"Araç Uyarısı\" satırları (muayene, emisyon, sigorta, kasko).",
  vehicle_notify_email_enabled: "Vadeleri tek bir tabloda toplayan e-posta (günlük 08:15).",
  vehicle_notify_to_assigned: "Araç kartında atanmış kişi(ler) varsa bildirim onlara gider.",
  vehicle_notify_to_managers: "\"Tüm Araçları Yönet\" yetkisi olanlara gider; sahipsiz araçların e-postası da onlara.",
  vehicle_notify_include_overdue: "Kapatılırsa yalnız yaklaşan vadeler bildirilir, gecikmişler sessiz kalır.",
  vehicle_notify_window_days: "Genel pencere. Yalnız tür ayarı 0 yazılırsa bu değer kullanılır. Hem zil hem e-posta aynı pencereyi kullanır.",
  vehicle_notify_window_inspection: "Muayene vadesine kaç gün kalınca bildirim başlasın. TÜVTÜRK randevusu yoğun dönemlerde gecikebildiği için önerilen: 45 gün. 0 = genel pencereyi kullan.",
  vehicle_notify_window_emission: "Egzoz emisyon vadesine kaç gün kalınca bildirim başlasın. İstasyonda randevusuz yapıldığı için önerilen: 15 gün. 0 = genel pencereyi kullan.",
  vehicle_notify_window_insurance: "Trafik sigortası bitişine kaç gün kalınca bildirim başlasın. Zorunlu sigortada kesinti olmaması için önerilen: 30 gün. 0 = genel pencereyi kullan.",
  vehicle_notify_window_kasko: "Kasko bitişine kaç gün kalınca bildirim başlasın. Teklif toplama süresi için önerilen: 30 gün. 0 = genel pencereyi kullan.",
  vehicle_notify_thresholds: "Vadeye kaç gün kalınca AYRI bir hatırlatma çıksın. Virgülle ayırın, örn: 1,7,15,30.",
  vehicle_notify_repeat_days: "Aynı vade için aynı kişiye yeniden e-posta gönderilmeden önce beklenecek gün.",
  reminder_email_enabled: "Kapatılırsa hatırlatma e-postası hiç gönderilmez; bildirim zili açıksa uyarılar yalnız panelde görünür.",
  reminder_inapp_enabled: "Kapatılırsa bildirim zilinde hatırlatma satırı çıkmaz. E-posta ile birlikte ikisi de kapatılırsa tarama hiç çalışmaz.",
  reminder_include_overdue: "Vadesi GEÇMİŞ kayıtlar da hatırlatılsın mı. Kapatmadan önce düşünün: açık iş emirlerinin çoğu zaman tamamı gecikmiş oluyor, kapatılırsa iş emri hatırlatması pratikte hiç çalışmaz.",
  reminder_repeat_days: "Aynı kayıt ve aynı basamak için aynı kişiye yeniden gönderilmeden önce beklenecek gün.",
  reminder_offer_renewal_enabled: "Teklif kalemlerinin periyodik yenileme tarihi (teklif takviminde görünen kayıtlar). Yenileme yaklaşınca sorumluya haber gider.",
  reminder_offer_renewal_thresholds: "Yenileme tarihine kaç gün kala AYRI bir hatırlatma çıksın. Yeni teklif hazırlanıp onaylanması haftalar sürebildiği için geniş tutuldu. Virgülle ayırın, örn: 7,15,30,60.",
  reminder_offer_decision_enabled: "Müşteriye gönderilmiş ama henüz onay/ret gelmemiş tekliflerin geçerlilik süresi dolmak üzereyken teklifi hazırlayan kişiye haber gider.",
  reminder_offer_decision_thresholds: "Teklifin geçerlilik bitişine kaç gün kala hatırlatma çıksın. Kısa tutulur: kalan sürede müşterinin aranması gerekiyor. Virgülle ayırın, örn: 1,3,7.",
  reminder_work_order_due_enabled: "Planlanan bitiş tarihi gelen ama henüz kapatılmamış iş emirleri. Hem iş emrini açan kişiye hem atanmış personele gider.",
  reminder_work_order_due_thresholds: "Planlanan bitişe kaç gün kala hatırlatma çıksın. Gecikmiş iş emirleri bu listeden bağımsız olarak \"Vadesi Geçmişleri de Bildir\" ayarına bakar. Virgülle ayırın, örn: 1,3.",
  reminder_next_inspection_enabled: "Onaylı raporlarda yazan \"sonraki muayene tarihi\". Tarih yaklaşınca yeni teklif/iş emri açılabilmesi için haber gider.",
  reminder_next_inspection_thresholds: "Sonraki muayene tarihine kaç gün kala hatırlatma çıksın. Teklif çıkarıp randevu almak için makul ön süre bırakın. Virgülle ayırın, örn: 15,30,45.",
  reminder_report_pending_enabled: "Sonucu henüz girilmemiş raporlar (iptal edilmemiş iş emrine bağlı). Vade, iş emrinin planlanan bitişidir; rapora atanan personele ve muayeneciye haber gider.",
  reminder_report_pending_thresholds: "İş emri bitişine kaç gün kala hatırlatma çıksın. Gecikmişler \"Vadesi Geçmişleri de Bildir\" ayarına bakar. Virgülle ayırın, örn: 1,3,7.",
  takvim_varsayilan_katmanlar: "Takvim açıldığında hangi katmanların işaretli geleceği. Kullanıcı ekranda yine açıp kapatabilir. Hiçbiri seçilmezse hepsi görünür.",
  takvim_renk_etiketleri: "Personel takvimdeki kayıtları bu renklerle işaretler; herkes aynı rengi görür.",
  offline_autofill_enabled: "Personel, çevrimdışı formda daha önce kendi doldurduğu raporlardan cevap kopyalayabilir. Kapatılırsa düğme çıkmaz ve telefona kaynak indirilmez.",
  leave_religious_holidays: "Her satıra bir gün, YYYY-AA-GG biçiminde (yıl-ay-gün). Arife gibi yarım günler için tarihin yanına \"yarım\" yazın: YYYY-AA-GG yarım. Tarihleri resmi takvimden alın; hatalı satırlar yok sayılır.",
};
const KATMAN: [string, string][] = [["tatiller", "Resmi tatiller"], ["izinler", "İzinliler"], ["is_emirleri", "İş emirleri"], ["etkinlikler", "Etkinlikler"], ["offer_renewal", "Teklif yenileme"],
  ["offer_decision", "Karar bekleyen teklif"], ["work_order_due", "İş emri teslimi"], ["next_inspection", "Sonraki muayene"], ["report_pending", "Yazılacak rapor"]];
const SABIT: T.Sabit[] = [{ gun: "1 Ocak", ad: "Yılbaşı", yarim: false }, { gun: "23 Nisan", ad: "Ulusal Egemenlik ve Çocuk Bayramı", yarim: false }, { gun: "1 Mayıs", ad: "Emek ve Dayanışma Günü", yarim: false },
  { gun: "19 Mayıs", ad: "Atatürk'ü Anma, Gençlik ve Spor Bayramı", yarim: false }, { gun: "15 Temmuz", ad: "Demokrasi ve Millî Birlik Günü", yarim: false }, { gun: "30 Ağustos", ad: "Zafer Bayramı", yarim: false },
  { gun: "28 Ekim", ad: "Cumhuriyet Bayramı Arifesi (öğleden sonra)", yarim: true }, { gun: "29 Ekim", ad: "Cumhuriyet Bayramı", yarim: false }];

const EPOSTA_AYAR = "work_order_email_template", EPOSTA_SUTUN = "work_order_email_sutunlar", EPOSTA_BASLIK = "work_order_email_tablo_basligi";
const EPOSTA_VARSAYILAN = "<p>Sayın _yetkili_,</p><p>_isEmriNo_ numaralı iş emrinize ait muayene raporlarınız aşağıdadır. Raporu açmak için giriş yapmanıza gerek yoktur.</p><p>_ozetKarti_</p><p>_raporTablosu_</p><p>_dugmeler_</p><p>Tüm raporlarınıza istediğiniz zaman müşteri portalından ulaşabilirsiniz.</p>";
const SUTUN_HEPSI = ["no", "ad", "adet", "sonuc", "ac"];
const SUTUN_ADLARI: Record<string, string> = { no: "Rapor no", ad: "Ekipman / hizmet", adet: "Adet", sonuc: "Sonuç", ac: "\"Aç\" bağlantısı" };
const BASLIK_VARS: Record<string, string> = { no: "Rapor No", ad: "Ekipman / Hizmet", adet: "Adet", sonuc: "Sonuç", ac: "Rapor" };
const DEGISKENLER = [
  { belirtec: "_ozetKarti_", etiket: "Özet kartı", aciklama: "İş emri no, tarih, firma, rapor sayısı ve sonuç dağılımı kutusu" },
  { belirtec: "_raporTablosu_", etiket: "Rapor tablosu", aciklama: "Raporların listesi (sütunlar aşağıdan seçilir). Metinde yoksa sona eklenir." },
  { belirtec: "_dugmeler_", etiket: "Düğmeler", aciklama: "\"Özet Raporu İndir\" ve \"Müşteri Portalına Git\" düğmeleri" },
  { belirtec: "_yetkili_", etiket: "Yetkili", aciklama: "Firma yetkilisinin adı (yoksa \"Yetkili\")" },
  { belirtec: "_isEmriNo_", etiket: "İş emri no", aciklama: "Örn. IE.26.00001" },
  { belirtec: "_firma_", etiket: "Firma", aciklama: "Müşteri firmanın adı" },
  { belirtec: "_sube_", etiket: "Şube", aciklama: "Şube adı (yoksa boş)" },
  { belirtec: "_tarih_", etiket: "Tarih", aciklama: "İş emri tarihi (gg.aa.yyyy)" },
  { belirtec: "_raporSayisi_", etiket: "Rapor sayısı", aciklama: "Gönderilen rapor adedi" },
  { belirtec: "_ozetRaporLinki_", etiket: "Özet rapor bağlantısı", aciklama: "Metin içinde \"Özet raporu indir\" bağlantısı" },
  { belirtec: "_portalLinki_", etiket: "Portal bağlantısı", aciklama: "Metin içinde \"Müşteri portalı\" bağlantısı" },
];
const ORNEK = [{ no: "M.26.00001", ad: "Topraklama Ölçümü", adet: "1", sonuc: "Uygun", ac: "Aç" }, { no: "M.26.00002", ad: "Paratoner Kontrolü", adet: "3", sonuc: "Şartlı Uygun", ac: "Aç" }] as Record<string, string>[];
const epostaTemizle = (html: string) => { const h = String(html || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F​-‍﻿]/g, ""); return h.replace(/<br\s*\/?>/gi, "").replace(/<[^>]+>/g, "").trim() === "" ? "" : h; };
const YAKIT: Record<string, string> = { diesel: "Dizel", gasoline: "Benzin", lpg: "LPG", electric: "Elektrik", other: "Diğer" };

const inp = "w-full px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const lbl = "block text-xs font-semibold text-text-secondary mb-1.5";
const truthy = (v: unknown) => v === "1" || v === 1 || v === true || v === "true";
const safeType = (t: string) => (["text", "email", "url", "number", "tel", "time", "date", "password"].includes(t) ? t : "text");
const labelFor = (n: string) => LABEL[n] || n.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
const Bilgi = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-4 p-3 bg-brand-50 dark:bg-brand-900/30 border border-brand-500/30 rounded-lg flex items-start gap-2 text-sm text-brand-700 dark:text-brand-200"> <span className="material-icons text-base mt-0.5 shrink-0" aria-hidden="true">info</span> <p>{children}</p> </div>
);
const Anahtar = ({ id, field, on, set, label }: { id?: string; field: string; on: boolean; set: (v: boolean) => void; label?: string }) => (
  <><input type="checkbox" id={id} aria-label={label} data-field={field} checked={on} onChange={(e) => set(e.target.checked)} className="sr-only peer" />
    <div className="w-10 h-5 bg-gray-200 dark:bg-gray-700 peer-focus:ring-2 peer-focus:ring-blue-300 rounded-full peer peer-checked:bg-blue-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all dark:peer-focus:ring-blue-700"></div></>
);

/* Orijinal duzlemFormHata: alana .is-invalid, altına p.dz-field-error */
function hataTemizle(kok: HTMLElement | null) { kok?.querySelectorAll(".dz-field-error[data-ayar-hata]").forEach((e) => e.remove()); kok?.querySelectorAll(".is-invalid").forEach((e) => e.classList.remove("is-invalid")); }
function hataGoster(kok: HTMLElement | null, hatalar: Record<string, string[]>) {
  if (!kok) return;
  for (const [ad, m] of Object.entries(hatalar)) {
    const el = kok.querySelector<HTMLElement>(`[name="${CSS.escape(ad)}"], [data-field="${CSS.escape(ad)}"], #s_${CSS.escape(ad)}`);
    if (!el) continue;
    el.classList.add("is-invalid");
    const p = document.createElement("p"); p.className = "dz-field-error text-xs mt-1"; p.setAttribute("data-ayar-hata", ""); p.setAttribute("aria-live", "polite"); p.textContent = m[0];
    (el.closest("[data-field-wrapper]") ?? el).insertAdjacentElement("afterend", p);
  }
}

export function Ayarlar({ allSettings: ilk }: { allSettings: Gruplar }) {
  const [all, setAll] = useState(ilk);
  const ilkDeger = useMemo(() => { const n: Record<string, string> = {}; Object.values(ilk).forEach((l) => l.forEach((s) => { n[s.name] = s.value ?? ""; })); return n; }, [ilk]);
  const [values, setValues] = useState<Record<string, string>>(ilkDeger);
  const [snapshot, setSnapshot] = useState(() => JSON.stringify(ilkDeger));
  const [files, setFiles] = useState<Record<string, File>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [drag, setDrag] = useState<string | null>(null);
  const [tab, setTab] = useState("company");
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [renkYeni, setRenkYeni] = useState<string[]>([]);
  const [hq, setHq] = useState({ province: "", district: "" });
  const [hqIller, setHqIller] = useState<string[]>([]);
  const [hqIlce, setHqIlce] = useState<Record<string, string[]>>({});
  const [hqPrices, setHqPrices] = useState<Record<string, { price: number; source: string; district: string | null }>>({});
  const [hqSaving, setHqSaving] = useState(false);
  const [hqError, setHqError] = useState("");
  const [eposta, setEposta] = useState(false);
  const [epostaTablo, setEpostaTablo] = useState<{ k: string; baslik: string; acik: boolean }[]>([]);
  const [onizleme, setOnizleme] = useState<{ acik: boolean; yuk: boolean; html: string }>({ acik: false, yuk: false, html: "" });
  const [onay, setOnay] = useState<{ title: string; text: string; ok: string; cancel: string } | null>(null);
  const onayCoz = useRef<(v: boolean) => void>(() => {});
  const kok = useRef<HTMLDivElement>(null);
  const hqPanel = useRef<HTMLDivElement>(null);
  const quill = useRef<ZmKontrol | null>(null);
  const kapat = useRef<HTMLButtonElement>(null);
  const [izinYerel, setIzinYerel] = useState<Record<string, { yT: string; yY: boolean; yA: string; hata: string; metinAcik: boolean }>>({});
  const [bugun] = useState(() => new Date());

  const dirty = JSON.stringify(values) !== snapshot || Object.keys(files).length > 0;
  const confirmAsync = (o: { title: string; message: string; confirmText: string; cancelText: string }) =>
    new Promise<boolean>((res) => { onayCoz.current = res; setOnay({ title: o.title, text: o.message, ok: o.confirmText, cancel: o.cancelText }); });
  const set = (name: string, v: string) => setValues((x) => ({ ...x, [name]: v }));
  const findSetting = useCallback((n: string) => { for (const g of Object.values(all)) { const s = g.find((x) => x.name === n); if (s) return s; } return null; }, [all]);

  /* e-posta tablo düzeni */
  const tabloYukle = useCallback((ham0: string) => {
    const ham = String(ham0 || "").trim(); let l: { k: string; baslik: string; acik: boolean }[] = [];
    if (ham.startsWith("[")) { try { l = ((JSON.parse(ham) || []) as { k: string; baslik?: string; acik?: boolean }[]).filter((c) => c && SUTUN_HEPSI.includes(c.k)).map((c) => ({ k: c.k, baslik: String(c.baslik || ""), acik: c.acik !== false })); } catch { l = []; } }
    else if (ham !== "") l = ham.split(",").map((k) => k.trim()).filter((k) => SUTUN_HEPSI.includes(k)).map((k) => ({ k, baslik: "", acik: true }));
    if (!l.some((c) => c.acik)) l = "no,ad,adet,sonuc,ac".split(",").map((k) => ({ k, baslik: "", acik: true }));
    const g = new Set<string>(); l = l.filter((c) => !g.has(c.k) && !!g.add(c.k));
    SUTUN_HEPSI.forEach((k) => { if (!g.has(k)) l.push({ k, baslik: "", acik: false }); });
    setEpostaTablo(l);
  }, []);
  const tabloKaydet = (l: { k: string; baslik: string; acik: boolean }[]) => {
    if (!l.some((c) => c.acik)) { l = l.map((c, i) => (i === 0 ? { ...c, acik: true } : c)); toast.info("En az bir sütun görünür kalmalı."); }
    setEpostaTablo(l);
    set(EPOSTA_SUTUN, JSON.stringify(l.map((c) => ({ k: c.k, baslik: c.baslik.trim().slice(0, 40), acik: c.acik }))));
  };

  const discard = () => { const v = JSON.parse(snapshot); setValues(v); setFiles({}); setPreviews({}); if (eposta) { quill.current?.htmlYaz(v[EPOSTA_AYAR] || EPOSTA_VARSAYILAN); tabloYukle(v[EPOSTA_SUTUN]); } };

  const loadHq = async () => {
    try { const r = await fetch("/data/turkey-cities.json"); const d = await r.json(); setHqIlce(d); setHqIller(Object.keys(d).sort((a, b) => a.localeCompare(b, "tr"))); }
    catch { setHqError("İl/ilçe verisi yüklenemedi."); return; }
    try {
      const r = await fetch("/api/fuel-settings", { headers: { Accept: "application/json" } });
      if (r.status === 403) { setHqError("Yakıt merkezi ayarını görüntüleme izniniz yok."); return; }
      const j = r.ok ? await r.json() : null;
      if (j && j.success) { setHq({ province: j.data.province || "", district: j.data.district || "" }); setHqPrices(j.data.prices || {}); }
      else setHqError("Yakıt merkezi ayarı alınamadı; sayfayı yenileyip tekrar deneyin.");
    } catch { setHqError("Yakıt merkezi ayarı alınamadı; bağlantınızı kontrol edin."); }
  };
  const saveHq = async () => {
    setHqSaving(true); setHqError(""); hataTemizle(hqPanel.current);
    try {
      const r = await fetch("/api/fuel-settings", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", "X-No-Form-Errors": "1" }, body: JSON.stringify(hq) });
      const j = await r.json();
      if (j.success) { setHqPrices(j.data.prices || {}); toast.success(j.message || "Fiyat ayarları güncellendi"); }
      else if (j.errors && typeof j.errors === "object") hataGoster(hqPanel.current, j.errors);
      else setHqError(j.message || "Kaydedilemedi.");
    } catch { setHqError("Sunucuya bağlanılamadı."); } finally { setHqSaving(false); }
  };

  const switchTab = async (k: string) => {
    if (dirty) {
      const ok = await confirmAsync({ title: "Kaydedilmemiş değişiklikler var", message: "Sekme değiştirilsin mi? Değişiklikleriniz kaybolacak.", confirmText: "Evet, değiştir", cancelText: "Vazgeç" });
      if (!ok) return; discard();
    }
    setTab(k);
    requestAnimationFrame(() => document.querySelector("[data-kaydirma-ipucu] nav button.border-blue-600")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }));
    if (k === "email" && !eposta) { tabloYukle(values[EPOSTA_SUTUN]); setEposta(true); }
    if (k === "headquarters" && hqIller.length === 0) await loadHq();
  };

  const acceptFile = (f: File, name: string) => {
    if (!["image/jpeg", "image/png", "image/jpg", "image/webp"].includes(f.type)) { toast.error("Sadece JPG, PNG veya WebP kabul edilir."); return; }
    if (f.size > 5 * 1024 * 1024) { toast.error("Dosya boyutu 5 MB'ı geçemez."); return; }
    setFiles((x) => ({ ...x, [name]: f }));
    const rd = new FileReader(); rd.onload = (e) => setPreviews((x) => ({ ...x, [name]: String(e.target?.result ?? "") })); rd.readAsDataURL(f);
  };
  const removePending = (n: string) => { setFiles((x) => { const y = { ...x }; delete y[n]; return y; }); setPreviews((x) => { const y = { ...x }; delete y[n]; return y; }); };
  const previewUrl = (s: Ayar) => previews[s.name] || s.preview_url || "";

  const renkListesi = (): RP.RenkSatir[] => {
    try { const d = JSON.parse(values.takvim_renk_etiketleri || "[]"); if (Array.isArray(d)) return d.map((r) => ({ anahtar: String(r.anahtar || ""), ad: String(r.ad ?? ""), renk: String(r.renk || "#2563eb") })); } catch { return []; }
    return [];
  };
  const renkYaz = (d: RP.RenkSatir[]) => set("takvim_renk_etiketleri", JSON.stringify(d));

  const saveAll = async () => {
    if (saving) return;
    if (renkListesi().some((r) => r.ad.trim() === "")) {
      toast.error("Renk etiketlerinde boş ad var. Adı girin ya da satırı silin.");
      setTab("reminders"); requestAnimationFrame(() => document.querySelector<HTMLElement>('.dz-renk-ad[aria-invalid="true"]')?.focus()); return;
    }
    setSaving(true); hataTemizle(kok.current);
    try {
      const initial = JSON.parse(snapshot) as Record<string, string>;
      const payload: { name: string; value: string }[] = [];
      Object.entries(values).forEach(([name, value]) => { const s = findSetting(name); if (!s || s.type === "image") return; if (initial[name] !== value) payload.push({ name, value: value ?? "" }); });
      if (payload.length) {
        const r = await fetch("/api/settings/bulk", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", "X-No-Form-Errors": "1" }, body: JSON.stringify({ settings: payload }) });
        const d = await r.json();
        if (!r.ok || !d.success) {
          if (r.status === 422 && d.errors) {
            const h: Record<string, string[]> = {};
            Object.entries(d.errors as Record<string, string[]>).forEach(([k, m]) => { const es = /^settings\.(\d+)\.(?:name|value)$/.exec(k); const a = es ? payload[Number(es[1])] : null; const t = a ? a.name : k; h[t] = (h[t] || []).concat(m); });
            hataGoster(kok.current, h);
          }
          throw new Error(r.status === 422 && d.errors ? "Lütfen işaretli alanları düzeltin." : (d.message || "Ayarlar güncellenirken bir hata oluştu."));
        }
      }
      const yeni = { ...values };
      for (const [name, file] of Object.entries(files)) {
        const fd = new FormData(); fd.append("name", name); fd.append("file", file);
        const r = await fetch("/api/settings", { method: "POST", headers: { Accept: "application/json", "X-No-Form-Errors": "1" }, body: fd });
        const d = await r.json();
        if (!r.ok || !d.success) {
          if (r.status === 422 && d.errors) { const g = document.getElementById("file_" + name); hataGoster((g?.closest("[data-field-wrapper]")?.parentElement as HTMLElement) ?? kok.current, d.errors); }
          throw new Error(r.status === 422 && d.errors ? "Lütfen işaretli alanları düzeltin." : (d.message || "Logo yüklenirken bir hata oluştu."));
        }
        if (d.data && d.data.value !== undefined) {
          yeni[name] = d.data.value;
          setAll((a) => Object.fromEntries(Object.entries(a).map(([g, l]) => [g, l.map((s) => (s.name === name ? { ...s, value: d.data.value, preview_url: d.data.preview_url } : s))])));
        }
      }
      setValues(yeni); setSnapshot(JSON.stringify(yeni)); setFiles({}); setPreviews({});
      setLastSaved(new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }));
      toast.success("Ayarlar başarıyla güncellendi.");
    } catch (err) { console.error(err); toast.error((err as Error).message || "Bir hata oluştu."); }
    finally { setSaving(false); }
  };
  const kaydetRef = useRef(saveAll); kaydetRef.current = saveAll;
  const dirtyRef = useRef(dirty); dirtyRef.current = dirty;
  const savingRef = useRef(saving); savingRef.current = saving;

  useEffect(() => {
    const bu = (e: BeforeUnloadEvent) => { if (dirtyRef.current) { e.preventDefault(); e.returnValue = ""; } };
    const ks = (e: KeyboardEvent) => { const isS = e.code === "KeyS" || (e.key && e.key.toLowerCase() === "s"); if ((e.ctrlKey || e.metaKey) && !e.altKey && isS) { e.preventDefault(); e.stopPropagation(); if (dirtyRef.current && !savingRef.current) kaydetRef.current(); } };
    window.addEventListener("beforeunload", bu); window.addEventListener("keydown", ks, { capture: true });
    return () => { window.removeEventListener("beforeunload", bu); window.removeEventListener("keydown", ks, { capture: true }); };
  }, []);
  useEffect(() => { if (onizleme.acik) kapat.current?.focus(); }, [onizleme.acik]);

  const epostaOnizle = async () => {
    if (onizleme.yuk) return; setOnizleme((o) => ({ ...o, yuk: true }));
    try {
      const r = await fetch("/api/settings/eposta-onizleme", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ sablon: values[EPOSTA_AYAR] || "", sutunlar: values[EPOSTA_SUTUN] || "", baslik: values[EPOSTA_BASLIK] || "" }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.message || "Önizleme hazırlanamadı.");
      setOnizleme({ acik: true, yuk: false, html: d.html });
    } catch (e) { toast.error((e as Error).message || "Önizleme hazırlanamadı."); setOnizleme((o) => ({ ...o, yuk: false })); }
  };

  const gizli = (k: string) => (tab === k ? undefined : { display: "none" as const });

  /* Bildirim/hatırlatma/güvenlik/rapor/çevrimdışı ortak kart şablonu */
  const kartlar = (grup: string, mn: number, mx: number, birim: string) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {(all[grup] || []).map((s) => (
        <div key={s.name} className={`border border-surface-200 rounded-lg p-4${s.name === "takvim_renk_etiketleri" ? " md:col-span-2" : ""}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0"> <label htmlFor={"s_" + s.name} className="block text-sm font-semibold text-text-primary">{labelFor(s.name)}</label> <p className="text-xs text-text-muted mt-1 leading-relaxed">{HELP[s.name] || ""}</p> </div>
            {s.type === "boolean" && <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5"> <Anahtar id={"s_" + s.name} field={s.name} on={truthy(values[s.name])} set={(v) => set(s.name, v ? "1" : "0")} /> </label>}
          </div>
          {s.type !== "boolean" && s.name !== "takvim_varsayilan_katmanlar" && s.name !== "takvim_renk_etiketleri" && (
            <div className="mt-3 flex items-center gap-2"> <input type={safeType(s.type)} name={s.name} id={"s_" + s.name} min={mn} max={mx} step={1} value={values[s.name] ?? ""} onChange={(e) => set(s.name, e.target.value)} className="w-28 px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" /> <span className="text-xs text-text-muted">{birim}</span> </div>
          )}
          {s.name === "takvim_varsayilan_katmanlar" && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {KATMAN.map(([k, l]) => { const sec = String(values[s.name] || "").split(",").map((x) => x.trim()).filter(Boolean); return (
                <label key={k} className="flex items-center gap-2 text-sm text-text-primary cursor-pointer min-h-[36px]"> <input type="checkbox" value={k} checked={sec.includes(k)} onChange={(e) => { const z = new Set(sec); if (e.target.checked) z.add(k); else z.delete(k); set(s.name, KATMAN.map(([x]) => x).filter((x) => z.has(x)).join(",")); }} className="rounded border-surface-200 text-brand-600 focus:ring-brand-600" /> <span>{l}</span> </label>); })}
            </div>
          )}
          {s.name === "takvim_renk_etiketleri" && (() => { const l = renkListesi(); return (
            <div className="mt-3">
              <ul className="dz-renk-liste" role="list">
                {l.map((r, i) => (
                  <li key={i} className="dz-renk-satir">
                    <input type="color" value={r.renk} aria-label={"Renk seçici, satır " + (i + 1)} onChange={(e) => { const x = RP.satirDegistir(l, i, "renk", e.target.value, renkYeni); setRenkYeni(x.yeniAnahtarlar); renkYaz(x.liste); }} className="dz-renk-secici" />
                    <div className="dz-renk-ad-kutu">
                      <input type="text" maxLength={30} autoComplete="off" value={r.ad} aria-label={"Etiket adı, satır " + (i + 1)} aria-invalid={r.ad.trim() === "" ? "true" : "false"} aria-describedby={r.ad.trim() === "" ? "renk-hata-" + i : undefined}
                        onChange={(e) => { const x = RP.satirDegistir(l, i, "ad", e.target.value, renkYeni); setRenkYeni(x.yeniAnahtarlar); renkYaz(x.liste); }} className="dz-renk-ad" />
                      <p id={"renk-hata-" + i} className="dz-renk-hata" role="alert" style={r.ad.trim() === "" ? undefined : { display: "none" }}> <span className="material-icons text-base" aria-hidden="true">error</span> Etiket adı boş bırakılamaz. </p>
                    </div>
                    <span className="dz-renk-cip" style={{ backgroundColor: r.renk, color: RP.yaziRengi(r.renk) }}>{r.ad.trim() || "Ad girin"}</span>
                    <button type="button" className="dz-renk-sil" aria-label={"Etiketi sil: " + (r.ad || i + 1)} onClick={async () => {
                      if (!(await confirmAsync({ title: "Etiket silinsin mi?", message: "Bu renkle işaretlenmiş kayıtlar etiketsiz görünür.", confirmText: "Sil", cancelText: "Vazgeç" }))) return;
                      renkYaz(renkListesiAnlik().filter((_, j) => j !== i));
                    }}> <span className="material-icons" aria-hidden="true">delete</span> </button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className="dz-renk-eylem" disabled={l.length >= RP.RENK_EN_COK} aria-describedby="renk-ekle-bilgi" onClick={() => { if (l.length >= RP.RENK_EN_COK) return; const x = RP.satirEkle(l, renkYeni); setRenkYeni(x.yeniAnahtarlar); renkYaz(x.liste); }}> <span className="material-icons text-base" aria-hidden="true">add</span> Renk ekle </button>
                <button type="button" className="dz-renk-eylem" onClick={async () => {
                  if (!(await confirmAsync({ title: "Varsayılan renkler yüklensin mi?", message: "Şu anki renk listesi silinip varsayılan 6 renk gelir. Bu renklerle işaretlenmiş kayıtlar etiketsiz görünebilir.", confirmText: "Evet, yükle", cancelText: "Vazgeç" }))) return;
                  setRenkYeni([]); renkYaz(RP.RENK_VARSAYILAN.map((r) => ({ ...r })));
                }}> <span className="material-icons text-base" aria-hidden="true">restart_alt</span> Varsayılanlara dön </button>
                <p id="renk-ekle-bilgi" className="text-xs text-text-muted">{l.length >= RP.RENK_EN_COK ? "En çok 12 renk eklenebilir." : ""}</p>
              </div>
            </div>); })()}
          {s.type === "boolean" && <p className={`mt-2 text-xs font-medium ${truthy(values[s.name]) ? "text-emerald-600 dark:text-emerald-400" : "text-text-muted"}`}>{truthy(values[s.name]) ? "Aktif" : "Pasif"}</p>}
        </div>
      ))}
    </div>
  );
  const valuesRef = useRef(values); valuesRef.current = values;
  const renkListesiAnlik = (): RP.RenkSatir[] => { try { const d = JSON.parse(valuesRef.current.takvim_renk_etiketleri || "[]"); return Array.isArray(d) ? d : []; } catch { return []; } };
  const bos = (grup: string, metin: string) => ((all[grup] || []).length === 0 ? <div className="p-4 text-sm text-text-muted border border-dashed border-surface-200 rounded-lg"> {metin} </div> : null);

  const izin = (n: string) => izinYerel[n] ?? { yT: "", yY: false, yA: "", hata: "", metinAcik: false };
  const izinSet = (n: string, p: Partial<ReturnType<typeof izin>>) => setIzinYerel((x) => ({ ...x, [n]: { ...izin(n), ...p } }));

  return (
    <div ref={kok} className="dz-ayar space-y-4">
      <div className="flex items-end justify-between gap-4 pb-3 border-b border-surface-200"> <div> <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Sistem Ayarları</h1> <p className="text-sm text-text-muted mt-1">Firma bilgileri, logolar ve çalışma saatleri</p> </div> <div className="hidden md:block text-xs text-gray-400 dark:text-gray-400">
        Kaydet: <kbd className="px-1.5 py-0.5 bg-surface-100 border border-gray-200 dark:border-gray-600 rounded text-text-secondary font-mono">Ctrl</kbd> + <kbd className="px-1.5 py-0.5 bg-surface-100 border border-gray-200 dark:border-gray-600 rounded text-text-secondary font-mono">S</kbd> </div> </div>
      {dirty && <div className="bg-warning-50 border border-warning-500/30 rounded-lg px-4 py-2.5 flex items-center justify-between gap-3"> <span className="text-sm text-warning-700">Kaydedilmemiş değişiklikleriniz var.</span> <div className="flex items-center gap-2"> <button type="button" onClick={discard} className="text-xs font-medium text-amber-700 dark:text-amber-300 hover:text-amber-900 dark:hover:text-amber-100 underline">
        Vazgeç
      </button> <button type="button" onClick={saveAll} disabled={saving} className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-md disabled:opacity-60"> <span>{saving ? "Kaydediliyor..." : "Şimdi Kaydet"}</span> </button> </div> </div>}
      <div className="bg-surface-0 rounded-xl shadow-sm border border-surface-200">
        <div className="border-b border-surface-200 relative"> <div className="overflow-x-auto scrollbar-hide" data-kaydirma-ipucu="" data-kaydirma-oklar=""> <nav className="flex px-2 sm:px-4 min-w-max" role="tablist" aria-label="Ayar grupları">
          {GRUP.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => switchTab(k)} className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2 ${tab === k ? "border-blue-600 text-brand-600 dark:text-brand-400" : "border-transparent text-text-muted hover:text-text-secondary"}`}> <span>{l}</span> </button>)}
        </nav> </div> </div>
        <div className="p-4 sm:p-6">
          {/* Firma Bilgileri */}
          <div style={gizli("company")}> <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(all.company || []).map((s) => <div key={s.name} className={s.type === "textarea" ? "md:col-span-2" : ""}> <label htmlFor={"s_" + s.name} className={lbl}>{labelFor(s.name)}</label>
              {s.type === "textarea" ? <textarea name={s.name} id={"s_" + s.name} rows={3} value={values[s.name] ?? ""} onChange={(e) => set(s.name, e.target.value)} className={inp}></textarea>
                : <input type={safeType(s.type)} name={s.name} id={"s_" + s.name} value={values[s.name] ?? ""} onChange={(e) => set(s.name, e.target.value)} autoComplete={s.name === "company_email" ? "email" : "off"} className={inp} />} </div>)}
          </div> </div>

          {/* Logo & Marka */}
          <div style={gizli("logo")}> <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(all.logo || []).map((s) => <div key={s.name}> <label htmlFor={(s.type === "image" ? "file_" : "s_") + s.name} className={lbl}>{labelFor(s.name)}</label>
              {s.type === "image" && <div> <div data-field-wrapper="" onDragOver={(e) => { e.preventDefault(); setDrag(s.name); }} onDragLeave={(e) => { e.preventDefault(); setDrag(null); }} onDrop={(e) => { e.preventDefault(); setDrag(null); const f = e.dataTransfer.files[0]; if (f) acceptFile(f, s.name); }}
                className={`relative border-2 border-dashed rounded-lg p-4 transition-colors ${drag === s.name ? "border-blue-500 bg-brand-50 dark:bg-brand-900/30" : "border-surface-200 hover:border-blue-400 dark:hover:border-blue-500"}`}>
                {previewUrl(s) ? <div className="flex items-center gap-3"> <img loading="lazy" src={previewUrl(s)} alt={s.name} className="h-20 w-auto max-w-[140px] object-contain border border-surface-200 rounded-md p-1.5 bg-white dark:bg-gray-800" /> <div className="flex-1 min-w-0"> <p className="text-xs font-medium text-text-primary truncate">{files[s.name] ? files[s.name].name : "Mevcut görsel"}</p> <p className="text-[11px] text-text-muted mt-0.5">PNG, JPG, JPEG, WebP • maks 5 MB</p> <div className="flex flex-wrap gap-2 mt-2"> <button type="button" onClick={() => document.getElementById("file_" + s.name)?.click()} className="px-2.5 py-1 text-[11px] font-medium text-brand-700 dark:text-brand-200 bg-brand-50 dark:bg-brand-900/30 hover:bg-brand-50 rounded-md"> Değiştir </button>
                  {files[s.name] && <button type="button" onClick={() => removePending(s.name)} className="px-2.5 py-1 text-[11px] font-medium text-danger-700 bg-danger-50 hover:bg-danger-50 rounded-md"> Seçimi iptal et </button>} </div> </div> </div>
                  : <div className="flex flex-col items-center justify-center py-6 text-center cursor-pointer" onClick={() => document.getElementById("file_" + s.name)?.click()}> <p className="text-sm font-medium text-text-secondary">Dosya seçin veya buraya bırakın</p> <p className="text-[11px] text-text-muted mt-1">PNG, JPG, JPEG, WebP • maks 5 MB • 4000x4000 px</p> </div>}
                <input type="file" data-field="file" id={"file_" + s.name} accept="image/jpeg,image/png,image/jpg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) acceptFile(f, s.name); e.target.value = ""; }} /> </div> </div>}
              {s.type === "boolean" && <label className="relative inline-flex items-center cursor-pointer mt-1"> <Anahtar id={"s_" + s.name} field={s.name} on={truthy(values[s.name])} set={(v) => set(s.name, v ? "1" : "0")} /> <span className="ml-2.5 text-xs font-medium text-text-secondary">{truthy(values[s.name]) ? "Aktif" : "Pasif"}</span> </label>}
            </div>)}
          </div> </div>

          {/* Lokasyon & Yakıt */}
          <div id="settings-hq-panel" ref={hqPanel} style={gizli("headquarters")}>
            <Bilgi>Merkez il/ilçeniz seçildiğinde araç yakıt formundaki birim fiyatlar saatlik güncel piyasa fiyatı ile otomatik dolar. Boş bırakılırsa varsayılan değerler kullanılır.</Bilgi>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4"> <div> <label htmlFor="hq-province" className={lbl}>İl</label> <select id="hq-province" name="province" value={hq.province} onChange={(e) => setHq({ province: e.target.value, district: "" })} className={inp}> <option value="">— Seçiniz —</option> {hqIller.map((p) => <option key={p} value={p}>{p}</option>)} </select> </div>
              <div> <label htmlFor="hq-district" className={lbl}>İlçe (opsiyonel)</label> <select id="hq-district" name="district" value={hq.district} onChange={(e) => setHq((x) => ({ ...x, district: e.target.value }))} disabled={!hq.province} className={inp + " disabled:opacity-50"}> <option value="">Tümü (il ortalaması)</option> {(hqIlce[hq.province] || []).map((d) => <option key={d} value={d}>{d}</option>)} </select> </div> </div>
            <div className="mt-5 p-4 bg-surface-50 rounded-lg"> <p className="text-xs font-semibold text-text-secondary mb-3">Şu anki yakıt fiyatları</p> <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
              {Object.entries(hqPrices).map(([t, m]) => <div key={t} className="flex items-center justify-between bg-surface-0 rounded px-3 py-2 border border-surface-200"> <span className="text-text-secondary">{YAKIT[t] || t}</span> <div className="text-right"> <div className="font-semibold text-text-primary"> <span>{m.price.toFixed(2)}</span> <span className="text-[10px] text-gray-500 dark:text-gray-400">{t === "electric" ? "₺/kWh" : "₺/L"}</span> </div>
                <div className={`text-[10px] ${m.source === "api" ? "text-green-600 dark:text-green-400" : m.source === "manual" ? "text-blue-600 dark:text-blue-400" : "text-gray-400"}`}> <span>{m.source === "api" ? "Güncel · " + (m.district || "") : m.source === "manual" ? "Manuel" : "Varsayılan"}</span> </div> </div> </div>)}
            </div> </div>
            <div className="mt-4 flex justify-end gap-2"> <button type="button" onClick={saveHq} disabled={hqSaving || !hq.province} className="px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-60 rounded-lg"> <span>{hqSaving ? "Güncelleniyor..." : "Kaydet & Fiyatları Güncelle"}</span> </button> </div>
            <p className="mt-2 text-xs text-red-500 dark:text-red-400" style={hqError ? undefined : { display: "none" }}>{hqError}</p>
          </div>

          {/* Çalışma Saatleri */}
          <div style={gizli("working_hours")}>
            <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-surface-200"> <span className="text-xs font-medium text-text-muted mr-1">Hızlı şablon:</span>{" "}
              {([["09:00", "18:00"], ["08:00", "17:00"]] as const).map(([b, s]) => <button key={b} type="button" onClick={() => setValues((x) => { const y = { ...x }; GUNLER.slice(0, 5).forEach(([d]) => { y[`working_hours_${d}_start`] = b; y[`working_hours_${d}_end`] = s; y[`working_hours_${d}_closed`] = "0"; }); return y; })} className="px-2.5 py-1 text-xs font-medium text-text-secondary bg-surface-100 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-md">{`Hafta içi ${b} - ${s}`}</button>).flatMap((x) => [x, " "])}
              <button type="button" onClick={() => setValues((x) => ({ ...x, working_hours_saturday_closed: "1", working_hours_sunday_closed: "1" }))} className="px-2.5 py-1 text-xs font-medium text-text-secondary bg-surface-100 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-md">Cumartesi &amp; Pazar kapalı</button>{" "}
              <button type="button" onClick={() => setValues((x) => { const y = { ...x }; GUNLER.forEach(([d]) => { y[`working_hours_${d}_closed`] = "1"; }); return y; })} className="px-2.5 py-1 text-xs font-medium text-danger-700 bg-red-50 dark:bg-red-900/30 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-md ml-auto">Tüm günleri kapat</button> </div>
            <div className="space-y-3">
              {GUNLER.map(([d, l]) => { const k = truthy(values[`working_hours_${d}_closed`]); return <div key={d} className="border border-surface-200 rounded-lg p-4"> <div className="flex items-center justify-between mb-3"> <h3 className="text-sm font-semibold text-text-primary">{l}</h3> <label className="relative inline-flex items-center cursor-pointer"> <input type="checkbox" aria-label={l + " kapalı"} data-field={`working_hours_${d}_closed`} checked={k} onChange={(e) => set(`working_hours_${d}_closed`, e.target.checked ? "1" : "0")} className="sr-only peer" /> <div className="w-9 h-5 bg-gray-200 dark:bg-gray-700 rounded-full peer peer-checked:bg-red-600 peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all"></div> <span className={`ml-2 text-xs font-medium ${k ? "text-red-600 dark:text-red-400" : "text-text-muted"}`}>{k ? "Kapalı" : "Açık"}</span> </label> </div>
                <div className={`grid grid-cols-2 gap-3${k ? " opacity-40 pointer-events-none" : ""}`}>
                  {(["start", "end"] as const).map((x) => <div key={x}> <label htmlFor={`wh_${d}_${x}`} className="block text-[11px] font-medium text-gray-600 dark:text-gray-400 mb-1">{x === "start" ? "Başlangıç" : "Bitiş"}</label> <input type="time" id={`wh_${d}_${x}`} data-field={`working_hours_${d}_${x}`} value={values[`working_hours_${d}_${x}`] ?? ""} onChange={(e) => set(`working_hours_${d}_${x}`, e.target.value)} className="w-full px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600" /> </div>)}
                </div> </div>; })}
            </div>
          </div>

          <div style={gizli("device_notifications")}>
            <Bilgi>Cihazların bakım / ara doğrulama / kalibrasyon vadeleri için gönderilen uyarılar. Uygulama içi bildirim her sabah <strong>08:00</strong>, e-posta <strong>08:30</strong>&apos;da çalışır.</Bilgi>
            {kartlar("device_notifications", 1, 365, "gün")} {bos("device_notifications", "Cihaz bildirim ayarları henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>
          <div style={gizli("vehicle_notifications")}>
            <Bilgi>Araçların muayene / egzoz emisyon / sigorta / kasko vadeleri için gönderilen uyarılar. Uygulama içi uyarılar bildirim zilinde canlı görünür, e-posta her sabah <strong>08:15</strong>&apos;te çalışır.</Bilgi>
            {kartlar("vehicle_notifications", 1, 365, "gün")} {bos("vehicle_notifications", "Araç bildirim ayarları henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>
          <div style={gizli("reminders")}>
            <Bilgi>Aynı ayarlar takvimdeki <strong>&quot;Yaklaşanlar&quot;</strong> uyarısını ve bildirim/e-postayı yönetir. <br />Teklif yenileme, karar bekleyen teklif, iş emri teslimi, sonraki muayene ve yazılacak rapor vadeleri için otomatik hatırlatma. Her sabah <strong>08:45</strong>&apos;te çalışır; kişi başına <strong>tek e-posta</strong> gönderilir, bildirim zilinde alan başına tek satır çıkar. <br /><strong>Basamaklar</strong> &quot;vadeye kaç gün kala ayrı bir hatırlatma çıksın&quot; demektir; tarama penceresi en büyük basamaktan türetilir, ayrıca girilmez.</Bilgi>
            {kartlar("reminders", 1, 365, "gün")} {bos("reminders", "Otomatik hatırlatma ayarları henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>
          <div style={gizli("security")}>
            <Bilgi>İki adımlı doğrulama (2FA) zorunluluğu. Açtığınızda ilgili kullanıcılar bir sonraki girişlerinde kurulum ekranına düşer ve <strong>kurmadan içeri giremez</strong>; oturumu zaten açık olanlar da ilk isteklerinde kuruluma yönlendirilir. Kullanıcı zorunluyken doğrulamayı kendisi kapatamaz. <br /><strong>Açmadan önce:</strong> telefonunu kaybeden kullanıcının tek kurtuluş yolu, yöneticinin <em>Kullanıcılar</em> ekranından 2FA sıfırlamasıdır.</Bilgi>
            {kartlar("security", 0, 1, "")} {bos("security", "Güvenlik ayarları henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>
          <div style={gizli("report_approval")}>
            <Bilgi>ISO/IEC 17020 tarafsızlık gereği bir muayene raporunu, onu dolduran muayeneciden <strong>farklı bir personel</strong> onaylamalıdır. Açıkken onaylayıcı seçilmemiş rapor muayenecinin tek onayıyla bitmez; e-imzalı onay ve dış kaynak PDF yüklemesi de bu kurala uyar. <br /><strong>Kapatmak</strong> yalnız tek personelle çalışan kurulumlar içindir ve akreditasyon denetiminde bağımsızlık bulgusu doğurabilir. Her değişiklik denetim kaydına yazılır. <br /><strong>Revizyon etiketi:</strong> kapalıyken revize edilen raporun numarası değişmez (-RV1, -RV2 eklenmez). Revizyon yine sayılır: PDF alt bilgisinde &quot;… N. revizyonudur&quot; ibaresi ve müşteri ekranındaki &quot;Revizyon N&quot; işareti korunur (ISO/IEC 17020: değiştirilen rapor tanınabilir kalmalı).</Bilgi>
            {kartlar("report_approval", 0, 1, "")} {bos("report_approval", "Rapor ayarı henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>
          <div style={gizli("offline_autofill")}>
            <Bilgi>Sahada personel, <strong>daha önce kendi doldurduğu</strong> raporlardan cevapları kopyalayabilir — internet olmasa bile. Gereken veri her senkronda telefona iner ve rapor başına yaklaşık <strong>1 KB</strong> yer tutar.</Bilgi>
            {kartlar("offline_autofill", 1, 20000, "adet")} {bos("offline_autofill", "Çevrimdışı kopyalama ayarı henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>

          {/* Saha Görev Formu */}
          <div style={gizli("field_survey")}>
            <Bilgi> Saha görevi sırasında doldurulup firmaya <strong>ıslak imzayla</strong> verilen formun yapılandırması. Künye alanları (Doküman No / Yayın / Revizyon) formun başlığında görünür; belgenin kalite sistemi dokümanı olarak takip edilebilmesi için doldurulması gerekir. <strong>Boş bırakılan künye alanı formda tire (—) olarak basılır.</strong> </Bilgi>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(all.field_survey || []).map((s) => <div key={s.name} className={s.type === "textarea" ? "md:col-span-2" : ""}> <label htmlFor={"s_" + s.name} className={lbl}>{labelFor(s.name)}</label>
                {s.type === "textarea" ? <textarea name={s.name} id={"s_" + s.name} rows={4} value={values[s.name] ?? ""} onChange={(e) => set(s.name, e.target.value)} className={inp}></textarea>
                  : <input type={safeType(s.type)} name={s.name} id={"s_" + s.name} value={values[s.name] ?? ""} onChange={(e) => set(s.name, e.target.value)} autoComplete="off" className={inp} />}
                <p className="text-xs text-text-muted mt-1 leading-relaxed">{HELP[s.name] || ""}</p> </div>)}
            </div>
            {bos("field_survey", "Saha görev formu ayarları henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>

          {/* E-posta */}
          <div style={gizli("email")} onKeyDown={(e) => { if (e.key === "Escape") setOnizleme((o) => ({ ...o, acik: false })); }}>
            <Bilgi> İş emrinden ya da rapordan <strong>&quot;Raporları gönder&quot;</strong> dediğinizde müşteriye giden e-postanın <strong>tamamı</strong>. Metni dilediğiniz gibi yazıp biçimlendirin (tablo, renk, yazı tipi dahil). <strong>Özet kartı</strong>, <strong>rapor tablosu</strong> ve <strong>düğmeler</strong> bloklarını istediğiniz yere koyun, sırasını değiştirin ya da kaldırın. Rapor tablosunu kaldırırsanız raporlar yine en sona eklenir. Göndermeden önce <strong>Önizle</strong> ile sonucu görün. </Bilgi>
            <label className={lbl} id="eposta-sablon-etiket">İş emri raporları e-postası</label>
            <div className="var-toolbar" role="group" aria-label="Blok ekle"> <span className="var-toolbar-label">Blok:</span>
              {DEGISKENLER.slice(0, 3).map((d) => <button key={d.belirtec} type="button" className="var-chip" title={d.aciklama} onClick={() => quill.current?.degiskenEkle(d.belirtec)}> <span className="material-icons" aria-hidden="true">add</span>{d.etiket} </button>)} </div>
            <div className="var-toolbar" role="group" aria-label="Değişken ekle"> <span className="var-toolbar-label">Ekle:</span>
              {DEGISKENLER.slice(3).map((d) => <button key={d.belirtec} type="button" className="var-chip" title={d.aciklama} onClick={() => quill.current?.degiskenEkle(d.belirtec)}> <span className="material-icons" aria-hidden="true">add</span>{d.etiket} </button>)} </div>
            <div className="editor-shell" aria-labelledby="eposta-sablon-etiket">
              {eposta ? <ZenginMetin name={EPOSTA_AYAR} kip="eposta" etiket="İş emri raporları e-postası" dataField={EPOSTA_AYAR} degiskenler={DEGISKENLER} kontrol={quill}
                defaultValue={values[EPOSTA_AYAR] || EPOSTA_VARSAYILAN} onChange={(h) => set(EPOSTA_AYAR, epostaTemizle(h))} /> : <div data-field={EPOSTA_AYAR}></div>}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2"> <p className="text-xs text-text-muted">Bağlantı eklemek için metni seçip bağlantı düğmesine basın. Boş bırakırsanız varsayılan metin kullanılır.</p> <div className="flex items-center gap-3">
              <button type="button" onClick={() => { quill.current?.htmlYaz(EPOSTA_VARSAYILAN); set(EPOSTA_AYAR, ""); }} className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">Varsayılan metne dön</button>
              <button type="button" onClick={epostaOnizle} disabled={onizleme.yuk} className="px-3 py-1.5 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-md disabled:opacity-60"> <span>{onizleme.yuk ? "Hazırlanıyor..." : "Önizle"}</span> </button> </div> </div>
            <fieldset className="mt-6 p-4 border border-surface-200 rounded-lg"> <legend className="px-1 text-xs font-semibold text-text-secondary">Rapor tablosu</legend>{" "}
              <label htmlFor="s_work_order_email_tablo_basligi" className={lbl}>Tablo başlığı</label>{" "}
              <input type="text" id="s_work_order_email_tablo_basligi" name="work_order_email_tablo_basligi" maxLength={200} value={values[EPOSTA_BASLIK] ?? ""} onChange={(e) => set(EPOSTA_BASLIK, e.target.value)} placeholder="Raporlar (_raporSayisi_)" className="w-full sm:w-96 px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" />{" "}
              <p className="text-xs text-text-muted mt-1"><code>_raporSayisi_</code> rapor adediyle değişir. Boş bırakılırsa varsayılan başlık kullanılır.</p>{" "}
              <p className="block text-xs font-semibold text-text-secondary mt-5 mb-1" id="eposta-sutun-etiket">Tablo düzeni</p>{" "}
              <p className="text-xs text-text-muted mb-2">Başlığa tıklayıp yazarak değiştirin; oklarla sütunu taşıyın, göz düğmesiyle gizleyin ya da gösterin. Alttaki satırlar örnektir; e-postada gerçek raporlar görünür.</p>
              <div className="overflow-x-auto rounded-lg border border-surface-200"> <table className="w-full text-sm" aria-labelledby="eposta-sutun-etiket"><thead className="bg-surface-100"><tr>
                {epostaTablo.map((c, i) => <th key={c.k} scope="col" className={`p-2 align-top text-left min-w-[9rem]${c.acik ? "" : " opacity-50"}`}>
                  <input type="text" maxLength={40} value={c.baslik} onChange={(e) => tabloKaydet(epostaTablo.map((x, j) => (j === i ? { ...x, baslik: e.target.value } : x)))} placeholder={BASLIK_VARS[c.k]} aria-label={"Sütun başlığı: " + SUTUN_ADLARI[c.k]} className="w-full px-2 py-1.5 text-xs font-semibold uppercase tracking-wide border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600" />
                  <div className="mt-1 flex items-center justify-between">
                    <button type="button" onClick={() => { if (i === 0) return; const l = epostaTablo.slice(); [l[i], l[i - 1]] = [l[i - 1], l[i]]; tabloKaydet(l); }} disabled={i === 0} aria-label={SUTUN_ADLARI[c.k] + " sütununu sola taşı"} className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded text-text-muted hover:text-text-primary disabled:opacity-30 focus:outline-none focus:ring-2 focus:ring-brand-600"> <span className="material-icons text-base" aria-hidden="true">chevron_left</span> </button>
                    <button type="button" onClick={() => tabloKaydet(epostaTablo.map((x, j) => (j === i ? { ...x, acik: !x.acik } : x)))} aria-pressed={c.acik ? "true" : "false"} aria-label={SUTUN_ADLARI[c.k] + (c.acik ? " sütununu gizle" : " sütununu göster")} className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded hover:text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-600 ${c.acik ? "text-brand-600 dark:text-brand-400" : "text-text-muted"}`}> <span className="material-icons text-base" aria-hidden="true">{c.acik ? "visibility" : "visibility_off"}</span> </button>
                    <button type="button" onClick={() => { if (i === epostaTablo.length - 1) return; const l = epostaTablo.slice(); [l[i], l[i + 1]] = [l[i + 1], l[i]]; tabloKaydet(l); }} disabled={i === epostaTablo.length - 1} aria-label={SUTUN_ADLARI[c.k] + " sütununu sağa taşı"} className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded text-text-muted hover:text-text-primary disabled:opacity-30 focus:outline-none focus:ring-2 focus:ring-brand-600"> <span className="material-icons text-base" aria-hidden="true">chevron_right</span> </button>
                  </div>
                  <span className="block text-[11px] font-normal normal-case text-text-muted">{SUTUN_ADLARI[c.k] + (c.acik ? "" : " (gizli)")}</span> </th>)}
              </tr></thead><tbody>
                {ORNEK.map((r, ri) => <tr key={ri} className="border-t border-surface-200">{epostaTablo.map((c) => <td key={c.k} className={`p-2 text-text-primary${c.acik ? "" : " opacity-30"}`}>{r[c.k]}</td>)}</tr>)}
              </tbody></table> </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2"> <p className="text-xs text-text-muted">En az bir sütun görünür kalır. Boş başlık varsayılan başlığı kullanır.</p> <button type="button" onClick={() => { set(EPOSTA_SUTUN, ""); tabloYukle(""); }} className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">Varsayılan düzene dön</button> </div>
            </fieldset>
            {!findSetting(EPOSTA_AYAR) && <div className="mt-3 p-4 text-sm text-text-muted border border-dashed border-surface-200 rounded-lg"> E-posta ayarı henüz oluşturulmamış (güncelleme sonrası gelir). </div>}
          </div>

          {/* İzin ve Tatiller */}
          <div className="dz-izin-sayfa" style={gizli("leave")}>
            <section className="dz-izin-bolum" aria-labelledby="izin-otomatik-baslik"> <h3 id="izin-otomatik-baslik" className="dz-izin-baslik">Otomatik tanınan günler</h3> <p className="dz-izin-aciklama"> Yıllık izin hesabında <strong>Pazar günleri ve resmi tatiller izinden düşülmez</strong> (İş Kanunu m.56). Aşağıdaki sabit tarihli tatiller kendiliğinden tanınır, bunları girmeniz gerekmez. </p>
              <ul className="dz-izin-cipler"> {SABIT.map((s) => <li key={s.gun} className="dz-izin-cip" title={s.ad}>{s.gun}{s.yarim ? " (öğleden sonra)" : ""}</li>).flatMap((x, i) => (i ? [" ", x] : [x]))} </ul> </section>
            <section className="dz-izin-bolum" aria-labelledby="izin-bayram-baslik"> <h3 id="izin-bayram-baslik" className="dz-izin-baslik">Bayram günleri</h3> <p className="dz-izin-aciklama"> Ramazan ve Kurban bayramlarının tarihleri her yıl değiştiği için <strong>yılda bir kez</strong> girilmelidir. Girilmezse bayram günleri izinden düşülür. </p>
              {(all.leave || []).map((s) => { const v = values[s.name] ?? "", y = izin(s.name), g = T.grupla(v), sy = T.sayac(v), yin = T.yinelenenler(v); const ekle = () => { const h = T.dogrula(y.yT); if (h === "") { set(s.name, T.ekle(v, y.yT, y.yY, y.yA)); izinSet(s.name, { yT: "", yY: false, yA: "", hata: "" }); } else izinSet(s.name, { hata: h }); }; return (
                <div key={s.name} className="dz-tatil"> <div className="dz-izin-alan"> <div className="dz-izin-giris"> <h4 className="dz-tatil-baslik">{labelFor(s.name)}</h4>
                  <p className="dz-tatil-eksik" role="status" style={T.yilEksik(v, bugun.getFullYear()) ? undefined : { display: "none" }}> Bu yıl için bayram günü girilmemiş; girilene kadar bayram günleri izinden düşülür. </p>
                  <div className="dz-tatil-ekle" role="group" aria-label="Bayram günü ekle"> <div className="dz-tatil-alan"> <label htmlFor={"tt_" + s.name} className="dz-tatil-etiket">Tarih</label> <DateInput id={"tt_" + s.name} value={y.yT} onChange={(x) => izinSet(s.name, { yT: x })} className="dz-tatil-girdi" ariaLabel="Tarih" /> </div>
                    <div className="dz-tatil-alan dz-tatil-alan-genis"> <label htmlFor={"ta_" + s.name} className="dz-tatil-etiket">Açıklama (isteğe bağlı)</label> <input type="text" id={"ta_" + s.name} value={y.yA} onChange={(e) => izinSet(s.name, { yA: e.target.value })} maxLength={80} autoComplete="off" placeholder="Örn. Ramazan Bayramı 1. gün" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ekle(); } }} className="dz-tatil-girdi" /> </div>
                    <label className="dz-tatil-onay"> <input type="checkbox" checked={y.yY} onChange={(e) => izinSet(s.name, { yY: e.target.checked })} className="dz-tatil-kutu" /> <span>Yarım gün</span> </label>
                    <button type="button" onClick={ekle} className="dz-tatil-dugme">Listeye ekle</button> </div>
                  <p className="dz-izin-uyari dz-tatil-hata" role="alert" style={y.hata !== "" ? undefined : { display: "none" }}>{y.hata}</p>
                  {g.yillar.map((gr) => <section key={gr.yil} className="dz-tatil-yil" aria-labelledby={"ty_" + gr.yil}> <h5 id={"ty_" + gr.yil} className="dz-tatil-yil-baslik"> <span>{gr.yil}</span> <span className="dz-tatil-sayi">{gr.satirlar.length + " gün"}</span> </h5> <ul className="dz-tatil-liste">
                    {gr.satirlar.map((st) => <li key={st.idx} className="dz-tatil-satir">
                      <div className="dz-tatil-alan"> <label htmlFor={"td_" + st.idx} className="dz-tatil-etiket">Tarih</label> <DateInput id={"td_" + st.idx} defaultValue={st.tarih} disabled={st.otomatik} onChange={(x) => set(s.name, T.degistir(v, st.idx, { tarih: x }))} className="dz-tatil-girdi" ariaLabel="Tarih" /> <span className="dz-tatil-gun">{T.tarihEtiket(st.tarih)}</span> </div>
                      <div className="dz-tatil-alan dz-tatil-alan-genis"> <label htmlFor={"tx_" + st.idx} className="dz-tatil-etiket">Açıklama</label> <input type="text" id={"tx_" + st.idx} defaultValue={st.otomatik ? st.aciklama.replace(/^otomatik:\s*/i, "") : st.aciklama} readOnly={st.otomatik} maxLength={80} autoComplete="off" onBlur={(e) => { if (!st.otomatik && e.target.value !== st.aciklama) set(s.name, T.degistir(v, st.idx, { aciklama: e.target.value })); }} className="dz-tatil-girdi" /> <span className="dz-tatil-rozet" style={st.otomatik ? undefined : { display: "none" }}>Otomatik güncellenir</span> </div>
                      <label className="dz-tatil-onay"> <input type="checkbox" checked={st.yarim} onChange={(e) => set(s.name, T.degistir(v, st.idx, { yarim: e.target.checked }))} className="dz-tatil-kutu" /> <span>Yarım gün</span> </label>
                      <button type="button" className="dz-tatil-sil" aria-label={T.tarihEtiket(st.tarih) + " gününü listeden kaldır"} onClick={() => set(s.name, T.sil(v, st.idx))}>Kaldır</button>
                    </li>)} </ul> </section>)}
                  {T.coz(v).length === 0 && <p className="dz-tatil-bos">Henüz bayram günü girilmemiş. Yukarıdan tarih seçip listeye ekleyin.</p>}
                  {g.gecersiz.length > 0 && <section className="dz-tatil-gecersiz" aria-labelledby="tg_baslik"> <h5 id="tg_baslik" className="dz-izin-uyari">Tanınmayan satırlar (kaydedilse de yok sayılır)</h5> <ul className="dz-tatil-liste">
                    {g.gecersiz.map((st) => <li key={st.idx} className="dz-tatil-satir dz-tatil-satir-sade"> <code className="dz-tatil-ham">{st.ham}</code> <button type="button" className="dz-tatil-sil" aria-label={st.ham + " satırını kaldır"} onClick={() => set(s.name, T.sil(v, st.idx))}>Kaldır</button> </li>)} </ul> </section>}
                  <p className="dz-izin-durum" aria-live="polite"> <span>{sy.gecerli + " geçerli gün"}</span> <span className="dz-izin-uyari" style={sy.gecersiz > 0 ? undefined : { display: "none" }}>{sy.gecersiz + " satırın biçimi tanınmadı, yok sayılacak"}</span> <span className="dz-izin-uyari" style={yin.length > 0 ? undefined : { display: "none" }}>{"Aynı tarih birden çok kez girilmiş: " + yin.join(", ") + " (sonuncusu geçerli olur)"}</span> </p>
                  <div className="dz-tatil-metin"> <button type="button" className="dz-tatil-metin-dugme" aria-expanded={y.metinAcik} aria-controls={"s_" + s.name} onClick={() => izinSet(s.name, { metinAcik: !y.metinAcik })}>{y.metinAcik ? "Metin görünümünü gizle" : "Metin olarak düzenle"}</button>
                    <div style={y.metinAcik ? undefined : { display: "none" }}> <label htmlFor={"s_" + s.name} className="dz-tatil-etiket">Liste metni (liste ile aynı veri)</label> <textarea name={s.name} id={"s_" + s.name} rows={8} value={v} onChange={(e) => set(s.name, e.target.value)} aria-describedby={"s_" + s.name + "_yardim"} placeholder={"YYYY-AA-GG yarım\nYYYY-AA-GG\nYYYY-AA-GG"} className="w-full px-3 py-2 text-sm font-mono border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600"></textarea> </div> </div>
                </div>
                  <aside className="dz-izin-ornek" aria-label="Yaklaşan tatiller"> <p className="dz-izin-ornek-baslik">Yaklaşan tatiller</p> <ol className="dz-tatil-yaklasan">
                    {T.yaklasan(v, SABIT, bugun, 5).map((t) => <li key={t.tarih} className="dz-tatil-yaklasan-oge"> <span className="dz-tatil-yaklasan-tarih">{T.tarihEtiket(t.tarih)}</span> <span className="dz-izin-ornek-metin">{t.ad + (t.yarim ? " (yarım gün)" : "")}</span> </li>)} </ol>
                    <p id={"s_" + s.name + "_yardim"} className="dz-izin-ornek-metin">{HELP[s.name] || ""}</p> </aside> </div> </div>); })}
            </section>
            {bos("leave", "İzin ve tatil ayarları henüz oluşturulmamış. Eklenmesi için sistem yöneticinizle iletişime geçin.")}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-surface-200 bg-surface-50 rounded-b-xl"> <div className="text-xs text-text-muted">
          {!dirty && lastSaved && <span>Son kayıt: <span className="font-medium text-text-secondary">{lastSaved}</span></span>}
          {dirty && <span className="text-amber-700 dark:text-amber-400 font-medium">Değişiklik var</span>} </div>
          <div className="flex items-center gap-2"> {dirty && <button type="button" onClick={discard} className="px-3 py-2 text-sm font-medium text-text-secondary bg-surface-100 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg">
            Vazgeç
          </button>} <button type="button" onClick={saveAll} disabled={saving} className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-60 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600 focus:ring-offset-2"> <span>{saving ? "Kaydediliyor..." : "Kaydet"}</span> </button> </div> </div>
      </div>

      {onizleme.acik && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="eposta-onizleme-baslik" onClick={(e) => { if (e.target === e.currentTarget) setOnizleme((o) => ({ ...o, acik: false })); }}> <div className="w-full max-w-3xl rounded-xl bg-surface-0 shadow-xl"> <div className="flex items-center justify-between border-b border-surface-200 px-4 py-3"> <h2 id="eposta-onizleme-baslik" className="text-sm font-semibold text-text-primary">E-posta önizlemesi <span className="font-normal text-text-muted">(örnek verilerle; gönderilmez)</span></h2> <button type="button" ref={kapat} onClick={() => setOnizleme((o) => ({ ...o, acik: false }))} className="rounded p-1 text-text-muted hover:text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-600" aria-label="Önizlemeyi kapat"> <span className="material-icons" aria-hidden="true">close</span> </button> </div> <iframe title="E-posta önizlemesi" sandbox="" srcDoc={onizleme.html} className="block h-[70vh] w-full border-0 rounded-b-xl"></iframe> </div> </div>}

      <AlertDialog open={!!onay} tone="warning" title={onay?.title ?? ""} text={onay?.text} ok={onay?.ok ?? ""} cancel={onay?.cancel}
        onOk={() => { setOnay(null); onayCoz.current(true); }} onCancel={() => { setOnay(null); onayCoz.current(false); }} />
    </div>
  );
}
