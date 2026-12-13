import "server-only";

/**
 * duzlem.io/dogrula canlandırması (orijinalden ölçüldü, 12.12.2026):
 *  - POST /dogrula (kod) → 303 /dogrula/{KOD}
 *  - GET /dogrula/{kod}: kod [A-Za-z0-9-]+ değilse 404; büyük harfe çevrilip kutuya yazılır.
 *    Yalnız DZL-ORNEK-2418 "Geçerli" kartı, diğerleri "bulunamadı" uyarısı gösterir.
 *    Sonuç sayfasında hreflang bağlantıları ve "Son güncelleme" satırı yoktur, robots "noindex, follow".
 */
export const DOGRULA_KOD = /^[A-Za-z0-9-]+$/;
export const ORNEK_KOD = "DZL-ORNEK-2418";

const IPUCU_BAS = '<div class="sim__hint">';
const IPUCU_SON = "<p>Müşteri raporun üzerindeki QR'ı okutur ya da kodu buraya girer.</p>\n              </div>";

const KART = `<div class="verify-card" data-state="ok" style="margin:20px 0 0">
                <div class="verify-card__head">
                  <span class="badge badge--ok">
                    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <circle cx="7" cy="7" r="6" stroke="currentColor" stroke-width="1.2"/>
                      <path d="M4.2 7.2 6.2 9.2l3.7-4" stroke="currentColor" stroke-width="1.5"
                            stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    Geçerli
                  </span>
                  <span class="mono verify-card__code">DZL-ORNEK-2418</span>
                </div>

                <dl class="verify-card__rows">
                  <div><dt>Rapor no</dt><dd class="mono">#2418</dd></div>
                  <div><dt>Rapor tipi</dt><dd>Topraklama Tesisatı Periyodik Kontrol Raporu</dd></div>
                  <div><dt>Düzenleyen</dt><dd>Örnek Muayene Hizmetleri A.Ş.</dd></div>
                  <div><dt>Kontrol tarihi</dt><dd class="mono">14.07.2026</dd></div>
                  <div><dt>Geçerlilik</dt><dd class="mono">14.07.2027</dd></div>
                  <div><dt>İmza</dt><dd>Nitelikli e-imza · zaman damgalı</dd></div>
                </dl>
              </div>`;

const YOK = `<div class="notice notice--error" role="alert" style="margin:20px 0 0">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="8.6" stroke="currentColor" stroke-width="1.4"/>
                  <path d="M10 5.6v5M10 13.6v.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
                </svg>
                <div>
                  <strong>Bu koda ait bir rapor bulunamadı.</strong>
                  <p>Gerçek sistemde bu ekran, kodun yanlış girildiğini ya da raporun
                     bu kuruluşa ait olmadığını gösterir.</p>
                </div>
              </div>`;

/** /dogrula ham HTML'inden /dogrula/{kod} sonuç sayfasını üretir (kod önceden DOGRULA_KOD ile denetlenmiş olmalı). */
export function dogrulaSonuc(html: string, kodHam: string) {
  const kod = kodHam.toUpperCase();
  let h = html;
  h = h.replace(/<link rel="alternate" hreflang="[^"]*" href="https:\/\/duzlem\.io\/dogrula">\n/g, "");
  h = h.replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, follow">');
  h = h.replace('placeholder="DZL-XXXX-0000" value=""', `placeholder="DZL-XXXX-0000" value="${kod}"`);
  const i = h.indexOf(IPUCU_BAS);
  const j = h.indexOf(IPUCU_SON, i);
  if (i >= 0 && j > i) h = h.slice(0, i) + (kod === ORNEK_KOD ? KART : YOK) + h.slice(j + IPUCU_SON.length);
  h = h.replace(/[ \t]*<div class="container"><p class="sayfa-tarih mono sayfa-tarih--alt">[\s\S]*?<\/p><\/div>\n/, "");
  return h;
}
