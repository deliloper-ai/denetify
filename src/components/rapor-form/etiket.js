/* eslint-disable */
// @ts-nocheck
/* Orijinal rapor formu karekod etiketi satır içi betiği (fc.duzlem.io, birebir); rapor kimliği parametreyle gelir. */
export function etiketKur(RAPOR_ID) {
(function () {
'use strict';
var REPORT_ID = String(RAPOR_ID);
var summaryEl = document.getElementById('label-summary');
var btnEl     = document.getElementById('label-assign-btn');
if (!summaryEl || !btnEl) return;
var reportLabel = '';
var currentLabels = [];
function esc(s) {
return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
});
}
function api(url, opts) {
opts = opts || {};
opts.headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
return fetch(url, opts);
}
function render(labels) {
currentLabels = labels || [];
window.__dzEtiketKodlari = currentLabels.map(function (l) { return l.code; });
if (typeof window.dzEkipmanOzetiYenile === 'function') window.dzEkipmanOzetiYenile();
if (!labels.length) {
summaryEl.innerHTML = '<span class="text-text-muted">Bu rapora karekod atanmamış.</span>';
return;
}
summaryEl.innerHTML = labels.map(function (l) {
return '<span class="inline-flex items-center gap-1.5 mr-2 mb-0.5">'
+ '<span class="font-mono font-semibold">' + esc(l.code) + '</span>'
+ '<button type="button" data-lbl="' + l.id + '" title="Bağlantıyı kaldır"'
+ ' class="lbl-del material-icons text-[15px] text-text-muted hover:text-red-600 leading-none dark:hover:text-red-400">close</button>'
+ '</span>';
}).join('');
Array.prototype.forEach.call(summaryEl.querySelectorAll('.lbl-del'), function (b) {
b.addEventListener('click', function () { detach(b.dataset.lbl); });
});
}
function load() {
api('/api/reports/' + REPORT_ID + '/labels')
.then(function (r) { return r.ok ? r.json() : { data: [] }; })
.then(function (j) { render(j.data || []); })
.catch(function () {
summaryEl.innerHTML = '<span class="text-text-muted">Etiket bilgisi alınamadı.</span>';
});
}
function detach(labelId) {
confirmDialog({
title: 'Karekod bağlantısı kaldırılsın mı?',
message: 'Etiket fiziksel olarak ekipmanın üzerinde duruyor. Bağlantı kaldırılırsa '
+ 'o sticker başka bir rapora bağlanabilir hâle gelir.',
type: 'danger',
confirmText: 'Kaldır',
cancelText: 'Vazgeç',
onConfirm: function () {
api('/api/reports/' + REPORT_ID + '/labels', {
method: 'DELETE',
headers: { 'Content-Type': 'application/json', 'X-No-Form-Errors': '1' },
body: JSON.stringify({ label_id: parseInt(labelId, 10) }),
})
.then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
.then(function (res) {
if (typeof toastr !== 'undefined') {
res.ok ? toastr.success(res.j.message) : toastr.error(res.j.message || 'Kaldırılamadı.');
}
load();
})
.catch(function () {
if (typeof toastr !== 'undefined') toastr.error('Bağlantı hatası.');
});
}
});
}
function chooseLabelAction(codes) {
return new Promise(function (resolve) {
var ov = document.createElement('div');
ov.className = 'fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4';
ov.innerHTML =
'<div class="bg-surface-0 rounded-xl shadow-xl border border-surface-200 w-full max-w-md p-5">'
+ '<h3 class="text-base font-semibold text-text-primary flex items-center gap-2 mb-1">'
+ '<span class="material-icons text-amber-500 text-[20px] dark:text-amber-400" aria-hidden="true">qr_code_2</span>Bu raporda zaten karekod var</h3>'
+ '<p class="text-sm text-text-muted mb-4">Bağlı karekod(lar): <span class="font-mono font-semibold text-text-primary">'
+ esc(codes.join(', ')) + '</span>. Ne yapmak istersiniz?</p>'
+ '<div class="space-y-2">'
+ '<button data-act="replace" class="w-full text-left px-4 py-3 rounded-lg border border-surface-200 hover:border-brand-400 hover:bg-surface-50 transition-colors">'
+ '<div class="text-sm font-semibold text-text-primary">Değiştir</div>'
+ '<div class="text-xs text-text-muted">Eski karekod(lar) kaldırılır (boş stoğa döner), yenisi bağlanır.</div></button>'
+ '<button data-act="add" class="w-full text-left px-4 py-3 rounded-lg border border-surface-200 hover:border-brand-400 hover:bg-surface-50 transition-colors">'
+ '<div class="text-sm font-semibold text-text-primary">Yine de Ekle</div>'
+ '<div class="text-xs text-text-muted">Rapor birden fazla karekod taşır (ör. eskisi yıprandı, yeniden basıldı).</div></button>'
+ '<button data-act="cancel" class="w-full px-4 py-2.5 rounded-lg text-sm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 transition-colors">Vazgeç</button>'
+ '</div></div>';
document.body.appendChild(ov);
function done(val) { ov.remove(); resolve(val); }
ov.addEventListener('click', function (e) {
if (e.target === ov) return done(null);
var b = e.target.closest('[data-act]');
if (!b) return;
var act = b.getAttribute('data-act');
done(act === 'cancel' ? null : act);
});
});
}
function openScanner(mode) {
var replace = mode === 'replace';
var addMore = mode === 'add';
DuzlemQrScanner.open({
title: replace ? 'Karekodu Değiştir' : 'Karekod Ata',
hint: (reportLabel ? reportLabel + ' — ' : '')
+ (replace ? 'YENİ etiketi okutun; eski karekod kaldırılacak. ' : '')
+ 'etiketi kameraya gösterin. Okunmazsa fotoğrafını çekin ya da altındaki kodu yazın.',
onResult: function (value) {
return api('/api/reports/' + REPORT_ID + '/labels', {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'X-No-Form-Errors': '1' },
body: JSON.stringify({ value: value, replace: replace, allow_multiple: addMore }),
})
.then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
.then(function (res) {
if (res.ok) {
load();
if (typeof toastr !== 'undefined') toastr.success(res.j.message);
return { close: true };
}
return { message: res.j.message || 'Etiket bağlanamadı.', kind: 'err' };
})
.catch(function () {
return { message: 'Bağlantı hatası. Tekrar deneyin.', kind: 'err' };
});
},
});
}
btnEl.addEventListener('click', function () {
if (!window.DuzlemQrScanner) {
if (typeof toastr !== 'undefined') toastr.error('Karekod okuyucu yüklenemedi.');
return;
}
if (currentLabels.length > 0) {
var codes = currentLabels.map(function (l) { return l.code; });
chooseLabelAction(codes).then(function (act) {
if (act === null) return;
openScanner(act);
});
return;
}
openScanner(null);
});
var ssrReport = window.__DZP && window.__DZP.k1;
if (ssrReport && ssrReport.report_number) {
reportLabel = ssrReport.report_number;
} else {
api('/api/reports/' + REPORT_ID)
.then(function (r) { return r.ok ? r.json() : null; })
.then(function (j) {
var d = j && (j.data || j.report);
if (d && d.report_number) reportLabel = d.report_number;
})
.catch(function () {});
}
var ssrLabels = window.__DZP && window.__DZP.k11;
if (Array.isArray(ssrLabels)) {
render(ssrLabels);
} else {
load();
}
})();
}
