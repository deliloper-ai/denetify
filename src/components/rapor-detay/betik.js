/* eslint-disable */
// @ts-nocheck
/* Orijinal rapor detayı satır içi betikleri (fc.duzlem.io, birebir): regenerateReportPdf ve taslaktanCek.
   Değişenler: rapor kimliği ve onay/e-imza durumu parametreyle gelir; oturum çerezle doğrulandığından boş token yerine yer tutucu kullanılır. */
export function raporDetayKur(RAPOR_NO_ID, ONAYLI, IMZALI) {
window.regenerateReportPdf = async function() {
const btn = document.getElementById('regen-btn');
const token = localStorage.getItem('token') || 'oturum';
if (!token) { toastr.error('Oturum bulunamadı, tekrar giriş yapın.'); return; }
const onayliydi = ONAYLI;
const imzaliydi = IMZALI;
if (onayliydi || imzaliydi) {
let mesaj = '';
if (imzaliydi && onayliydi) {
mesaj = 'Bu rapor e-imzalı ve onaylı. Yenilerseniz e-imza kaydı kaldırılacak, onay adımları sıfırlanacak ve rapor yeniden onay bekleyenler listesine düşecek. ';
} else if (imzaliydi) {
mesaj = 'Bu rapor e-imzalı. Yeni PDF imzasız üretileceği için mevcut e-imza kaydı kaldırılacak ve belgenin yeniden imzalanması gerekecek. ';
} else {
mesaj = 'Bu rapor onaylı. Yenilerseniz onay adımları sıfırlanacak ve rapor yeniden onay bekleyenler listesine düşecek. ';
}
mesaj += 'Excel hesaplamaları da yeniden yapılacağı için rapor içeriği değişebilir. Bu işlem geri alınamaz.';
const devam = await confirmAsync({
title: imzaliydi ? 'E-imzalı rapor yenilenecek' : 'Onaylı rapor yenilenecek',
message: mesaj,
type: 'danger',
confirmText: 'Evet, yenile',
cancelText: 'Vazgeç',
});
if (!devam) return;
}
if (btn) { btn.disabled = true; btn.style.opacity = '0.6'; btn.querySelector('.material-icons').style.animation = 'spin 1s linear infinite'; }
try {
const res = await fetch('/api/reports/' + RAPOR_NO_ID + '/regenerate-pdf', {
method: 'PATCH',
headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
});
const json = await res.json();
if (res.ok && json.status === 'success') {
toastr.success(json.message || 'PDF yeniden oluşturuluyor.');
setTimeout(() => window.location.reload(), 1200);
} else {
toastr.error(json.message || 'İşlem başarısız.');
if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.querySelector('.material-icons').style.animation = ''; }
}
} catch (e) {
toastr.error('Bağlantı hatası.');
if (btn) { btn.disabled = false; btn.style.opacity = '1'; btn.querySelector('.material-icons').style.animation = ''; }
}
};
(function () {
const RAPOR_ID = RAPOR_NO_ID;
const LISTE_SINIRI = 50;
function el(tag, text, style, cls) {
const e = document.createElement(tag);
if (text !== undefined && text !== null) e.textContent = text;
if (style) e.style.cssText = style;
if (cls) e.className = cls;
return e;
}
function butonDurumu(acik) {
const btn = document.getElementById('sync-btn');
if (!btn) return;
btn.disabled = !acik;
btn.style.opacity = acik ? '1' : '0.6';
const ikon = btn.querySelector('.material-icons');
if (ikon) ikon.style.animation = acik ? '' : 'spin 1s linear infinite';
}
function bolum(baslik, satirlar) {
const kutu = el('div', null, 'margin-top:14px;');
kutu.appendChild(el('div', baslik, 'font-weight:600;font-size:14px;margin-bottom:6px;', 'text-text-primary'));
const ul = el('ul', null, 'margin:0;padding-left:18px;font-size:13px;list-style:disc;', 'text-text-secondary');
satirlar.slice(0, LISTE_SINIRI).forEach(function (s) { ul.appendChild(el('li', s, 'margin-bottom:4px;')); });
if (satirlar.length > LISTE_SINIRI) {
ul.appendChild(el('li', '... ve ' + (satirlar.length - LISTE_SINIRI) + ' kayıt daha', 'list-style:none;margin-left:-18px;'));
}
kutu.appendChild(ul);
return kutu;
}
function parca() {
return Array.prototype.filter.call(arguments, function (x) { return x; }).join(' › ');
}
function pencereAc(d, token) {
const kaplama = el('div', null, 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:9999;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;');
kaplama.setAttribute('role', 'dialog');
kaplama.setAttribute('aria-modal', 'true');
kaplama.setAttribute('aria-label', 'Taslaktan çek');
const panel = el('div', null, 'width:100%;max-width:640px;max-height:85vh;overflow-y:auto;padding:20px;box-sizing:border-box;word-break:break-word;', 'bg-surface-0 border border-surface-200 rounded shadow-sm');
panel.appendChild(el('h3', 'Taslaktan çek ve PDF oluştur', 'font-size:18px;font-weight:600;margin:0 0 8px 0;', 'text-text-primary'));
panel.appendChild(el('p', 'Rapor, güncel rapor taslağının yapısına göre yeniden kurulacak ve cevaplar yeni yerlerine taşınacak. Eski içerik denetim kaydına yedeklenir.', 'font-size:13px;margin:0;', 'text-text-secondary'));
const sayilar = el('div', null, 'display:flex;flex-wrap:wrap;gap:8px 20px;margin-top:12px;font-size:14px;', 'text-text-primary');
sayilar.appendChild(el('span', 'Taşınacak cevap: ' + d.tasinan));
sayilar.appendChild(el('span', 'Değişmeyen: ' + d.degismeyen));
sayilar.appendChild(el('span', 'Taşınamayan: ' + d.eslesmeyen_sayisi, d.eslesmeyen_sayisi > 0 ? 'font-weight:600;color:#c62828;' : ''));
panel.appendChild(sayilar);
if (d.eslesmeyen_sayisi > 0) {
panel.appendChild(bolum('Taşınamayan cevaplar (rapordan çıkarılır, yedekte durur)', d.eslesmeyen.map(function (x) {
return parca(x.bolum, x.alt_baslik, x.soru) + ' — "' + x.deger_ozeti + '" (' + x.neden + ')';
})));
}
if (d.uyarilar && d.uyarilar.length) {
panel.appendChild(bolum('Uyarı: cevap taşınır ama seçenek artık yok', d.uyarilar.map(function (x) {
return parca(x.bolum, x.alt_baslik, x.soru) + ' — "' + x.deger_ozeti + '"';
})));
}
if (d.varsayilan_doldurulan && d.varsayilan_doldurulan.length) {
panel.appendChild(bolum('Taslaktan doldurulacak alanlar', d.varsayilan_doldurulan.map(function (x) {
return parca(x.bolum, x.alt_baslik, x.soru) + ' — "' + x.deger_ozeti + '"';
})));
}
if (d.varsayilan_guncellenen && d.varsayilan_guncellenen.length) {
panel.appendChild(bolum('Taslaktaki yeni hazır cevapla güncellenecek alanlar', d.varsayilan_guncellenen.map(function (x) {
return parca(x.bolum, x.alt_baslik, x.soru) + ' — "' + x.eski_ozeti + '" → "' + x.deger_ozeti + '"';
})));
}
if (d.eklenen_alt_basliklar.length) {
panel.appendChild(bolum('Yeni alt başlıklar (hazır cevabı varsa o yazılır, yoksa boş gelir)', d.eklenen_alt_basliklar.map(function (x) { return parca(x.bolum, x.alt_baslik); })));
}
if (d.kaldirilan_alt_basliklar.length) {
panel.appendChild(bolum('Taslakta bulunamayan alt başlıklar', d.kaldirilan_alt_basliklar.map(function (x) { return parca(x.bolum, x.alt_baslik); })));
}
if (d.eklenen_sorular.length) {
panel.appendChild(bolum('Yeni sorular (hazır cevabı varsa o yazılır, yoksa boş gelir)', d.eklenen_sorular.map(function (x) { return parca(x.bolum, x.alt_baslik, x.soru); })));
}
if (d.kaldirilan_sorular.length) {
panel.appendChild(bolum('Taslakta bulunamayan sorular', d.kaldirilan_sorular.map(function (x) { return parca(x.bolum, x.alt_baslik, x.soru); })));
}
const dugmeler = el('div', null, 'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;margin-top:18px;');
const vazgec = el('button', 'Vazgeç', null, 'px-4 py-2 border border-surface-200 rounded shadow-sm text-crm font-medium text-text-secondary bg-surface-0 hover:bg-surface-100 transition-colors');
vazgec.type = 'button';
const uygula = el('button', 'Uygula ve PDF oluştur', null, 'px-4 py-2 rounded-lg shadow-sm text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 transition-colors');
uygula.type = 'button';
dugmeler.appendChild(vazgec);
dugmeler.appendChild(uygula);
panel.appendChild(dugmeler);
kaplama.appendChild(panel);
document.body.appendChild(kaplama);
function kapat() {
document.removeEventListener('keydown', esc, true);
if (kaplama.parentNode) kaplama.parentNode.removeChild(kaplama);
}
function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); kapat(); } }
document.addEventListener('keydown', esc, true);
kaplama.addEventListener('click', function (e) { if (e.target === kaplama) kapat(); });
vazgec.addEventListener('click', kapat);
uygula.addEventListener('click', async function () {
uygula.disabled = true; vazgec.disabled = true; uygula.style.opacity = '0.6';
butonDurumu(false);
try {
const res = await fetch('/api/reports/' + RAPOR_ID + '/sync-template', {
method: 'POST',
headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json', 'Content-Type': 'application/json' },
body: JSON.stringify({ onizleme_ozeti: d.onizleme_ozeti })
});
const json = await res.json().catch(function () { return {}; });
if (res.ok && json.status === 'success') {
kapat();
toastr.success(json.message || 'PDF yeniden oluşturuluyor.');
setTimeout(function () { window.location.reload(); }, 1500);
} else if (res.status === 409) {
kapat();
toastr.warning(json.message || 'Önizleme eskidi; yeniden alınıyor.');
butonDurumu(true);
window.taslaktanCek();
} else {
kapat();
toastr.error(json.message || 'İşlem başarısız.');
butonDurumu(true);
}
} catch (e) {
kapat();
toastr.error('Bağlantı hatası.');
butonDurumu(true);
}
});
uygula.focus();
}
window.taslaktanCek = async function () {
const token = localStorage.getItem('token') || 'oturum';
if (!token) { toastr.error('Oturum bulunamadı, tekrar giriş yapın.'); return; }
butonDurumu(false);
try {
const res = await fetch('/api/reports/' + RAPOR_ID + '/sync-template/preview', {
headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
});
const json = await res.json().catch(function () { return {}; });
butonDurumu(true);
if (!res.ok || json.status !== 'success') {
toastr.error(json.message || 'Önizleme alınamadı.');
return;
}
if (!json.data.degisiklik_var) {
toastr.info('Rapor zaten güncel taslakla aynı; yapılacak değişiklik yok.');
return;
}
pencereAc(json.data, token);
} catch (e) {
butonDurumu(true);
toastr.error('Bağlantı hatası.');
}
};
})();
}
