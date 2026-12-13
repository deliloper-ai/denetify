import { HIZLI_ETIKET_HTML } from "./sablon";

/**
 * Karekod stoğu modu (tur=qr_code). Orijinal sunucu bu modda Blade'i farklı basıyor (12.12.2026, iki modun ham HTML farkı):
 *  - metinler "rapor" yerine "karekod",
 *  - rapor satırındaki sonuç etiketi ve "Sonuç kategorisi" düğme grubu yok,
 *  - ayar panelinde "Baskı rengi" ve "Kategori yazıları ve renkleri" yerine tek bir not.
 * Bu bölümler basılırsa kategoriAyar.stok tanımsız olduğundan Alpine hata verir.
 */
function kes(t: string, bas: string, son: string, yeni: string) {
  const i = t.indexOf(bas);
  const j = i < 0 ? -1 : t.indexOf(son, i);
  if (i < 0 || j < 0) return t;
  return t.slice(0, i) + yeni + t.slice(j + son.length);
}

function stokSablonu(t: string) {
  const d: [string, string][] = [
    ["Boyutu ve raporları seçin, etiketi dilediğiniz gibi düzenleyip indirin.", "Karekod stoğu: boyutu ve karekodları seçin, etiketi dilediğiniz gibi düzenleyip indirin."],
    ["['Boyut', 'Raporlar', 'Tasarla ve indir']", "['Boyut', 'Karekodlar', 'Tasarla ve indir']"],
    ["Hangi raporlar?", "Hangi karekodlar?"],
    ["Etiket basılacak rapor bulunamadı. Raporlar sayfasından rapor seçip tekrar deneyin.", "Basılacak karekod bulunamadı. Karekod stoğu sayfasından bir parti seçip tekrar deneyin."],
    ["</span> rapor seçili. Bir seferde en çok 200 rapor.", "</span> karekod seçili. Bir seferde en çok 200 karekod."],
  ];
  for (const [a, b] of d) t = t.replace(a, b);
  t = t.replace(/\n[ \t]*<span class="ql-tag" :class="'is-' \+ r\.kategori" x-text="kategoriler\[r\.kategori\]"><\/span>/, "");
  t = kes(t, '<div class="ql-kat" role="group"', 'Her rapor kendi sonucunun tasarımıyla basılır.</span>\n            </div>', "");
  t = kes(
    t,
    '<h3 class="ql-panel-title">Baskı rengi</h3>',
    "Bu ayarları yalnız etiket şablonu düzenleme yetkisi olanlar değiştirebilir.</p>",
    '<p class="ql-note">Baskı rengi ve kategori yazıları rapor etiketi ekranından değiştirilir; karekod stoğu etiketi aynı baskı rengiyle basılır.</p>',
  );
  return t;
}

export const HIZLI_ETIKET_STOK_HTML = stokSablonu(HIZLI_ETIKET_HTML);
