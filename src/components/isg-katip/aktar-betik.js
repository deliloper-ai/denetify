/* eslint-disable */
// @ts-nocheck
/* Orijinal app.js window.duzlemIsgAktarim yardımcıları (olduğu gibi) */
var D=`isg_aktarim_durum`;function ie(e,t,n){if(!(n>0)||!(e>0)||!(t>e))return``;let r=e/(n/1e3),i=Math.max(1,Math.round((t-e)/r)),a=Math.floor(i/60),o=i%60,s=a>0?a+` dk `+o+` sn`:o+` sn`;return Math.round(r)+` satır/sn · yaklaşık `+s+` kaldı`}async function O(e,t,{deneme:n=3,bekle:r=e=>new Promise(t=>setTimeout(t,e)),iptalMi:i=()=>!1}={}){let a=`Bilinmeyen hata`;for(let o=1;o<=n;o++){if(i())return{ok:!1,iptal:!0,hata:`İptal edildi`};try{let n=await e(t,o);if(n&&n.success)return{ok:!0,sonuc:n,deneme:o};if(a=n&&n.message||`Kayıt hatası`,n&&n.kalici)return{ok:!1,hata:a}}catch(e){if(i())return{ok:!1,iptal:!0,hata:`İptal edildi`};if(e&&e.kalici)return{ok:!1,hata:e.message||`Önizleme süresi doldu`};a=`Bağlantı hatası`}o<n&&await r(400*o)}return{ok:!1,hata:a}}async function ae({parcaSayisi:e,tamamlanan:t=[],gonder:n,parcaSatirlari:r=()=>[],iptalMi:i=()=>!1,ilerleme:a=()=>{},bekle:o,deneme:s}){let c=new Set(t),l={imported:0,updated:0,hatalar:[],basarisiz:[],iptal:!1};for(let t=0;t<e;t++){if(c.has(t))continue;if(i()){l.iptal=!0;break}let e=await O(n,t,{iptalMi:i,bekle:o,deneme:s});if(e.iptal){l.iptal=!0;break}if(e.ok){l.imported+=e.sonuc.imported||0,l.updated+=e.sonuc.updated||0;let n=Array.isArray(e.sonuc.error_items)?e.sonuc.error_items:(e.sonuc.errors||[]).map(e=>({satir:``,neden:String(e)}));l.hatalar.push(...n.map(e=>({satir:e.row??e.satir??``,neden:e.reason??e.neden??``}))),c.add(t)}else{l.basarisiz.push(t);let n=r(t);n.length===0&&l.hatalar.push({satir:``,neden:`Parça `+(t+1)+` aktarılamadı: `+e.hata}),n.forEach(t=>l.hatalar.push({satir:t,neden:`Parça aktarılamadı: `+e.hata}))}a({parca:t,biten:c.size,basarisiz:l.basarisiz.length,tamamlanan:Array.from(c),toplam:l})}return l.tamamlanan=Array.from(c).sort((e,t)=>e-t),l}function oe(e){let t=e.hatalar.length;return e.iptal?{baslik:`Aktarım iptal edildi`,basarili:!1,hata:t}:t>0?{baslik:t+` satır aktarılamadı`,basarili:!1,hata:t}:{baslik:`İçe Aktarım Tamamlandı`,basarili:!0,hata:0}}function k(e){let t=String(e??``);return/^[=+\-@\t\r]/.test(t)&&(t=`'`+t),`"`+t.replace(/"/g,`""`)+`"`}function se(e){return`﻿`+[`Satır;Neden`].concat(e.map(e=>k(e.satir)+`;`+k(e.neden))).join(`\r
`)}function ce(e,t){try{e.setItem(D,JSON.stringify(t))}catch{}}function le(e,t=Date.now(),n=54e5){try{let r=JSON.parse(e.getItem(D)||`null`);return!r||!r.session||!(r.parcaSayisi>0)||!Array.isArray(r.tamamlanan)?null:t-(r.zaman||0)>n?(e.removeItem(D),null):r}catch{return null}}function ue(e){try{e.removeItem(D)}catch{}}typeof window<`u`&&(window.duzlemIsgAktarim={kalanSureMetni:ie,parcaGonder:O,parcalariAktar:ae,sonucOzeti:oe,hataCsv:se,durumKaydet:ce,durumOku:le,durumSil:ue});

/* Orijinal isg-katip/import sayfa betiği birebir (DOMContentLoaded gövdesi); yalnızca token denetimi çıkarıldı. */
export function isgAktarKur() {
const token = ''; // bizde oturum çerezle; orijinaldeki localStorage token denetimi gerekmiyor
const AK = window.duzlemIsgAktarim;

let selectedFile  = null;
let session       = null;
let parcaSayisi   = 0;
let toplamKayit   = 0;
let gosterilenParca = 0;
let gosterilen    = 0;
let importAborted = false;
let calisiyor     = false;
let abortCtl      = null;
let sonHatalar    = [];
let kuyruk        = null;
const satirOnbellek = {};

const STATUS_MAP = {
devam_eden:                      { label: 'Devam Eden',            color: 'green'  },
onay_bekleyen:                   { label: 'Onay Bekleyen',         color: 'blue'   },
guncellenmesi_gereken:           { label: 'Güncellenmesi Gereken', color: 'yellow' },
sure_guncellemesi_onay_bekleyen: { label: 'Süre Güncelleme Onayı', color: 'indigo' },
asgari_sureden_fazla:            { label: 'Asgari Süreden Fazla',  color: 'orange' },
gecmis:                          { label: 'Geçmiş',               color: 'gray'   },
sonlandirilmis:                  { label: 'Sonlandırılmış',       color: 'red'    },
iptal_edilen:                    { label: 'İptal Edilen',         color: 'red'    },
};
const COLOR_CLASSES = {
green:  'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
blue:   'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
yellow: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300',
orange: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
gray:   'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
red:    'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
};

const fileInput = document.getElementById('file-input');
const dropZone  = document.getElementById('drop-zone');

fileInput.addEventListener('change', e => setFile(e.target.files[0]));
dropZone.addEventListener('dragover',  e => { e.preventDefault(); dropZone.classList.add('drop-active'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drop-active'));
dropZone.addEventListener('drop', e => {
e.preventDefault(); dropZone.classList.remove('drop-active');
if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
});

window.addEventListener('beforeunload', function (e) {
if (!calisiyor) return;
e.preventDefault();
e.returnValue = '';
});

function el(id) { return document.getElementById(id); }
function authHeaders(extra) {
return Object.assign({
'Authorization': 'Bearer ' + token,
'X-No-Loading': '1',
'Accept': 'application/json',
}, extra || {});
}
function bekle(ms) { return new Promise(c => setTimeout(c, ms)); }

function setFile(f) {
if (!f) return;
if (!f.name.match(/\.(xlsx|xls)$/i)) { toastr.error('Sadece .xlsx veya .xls dosyası yüklenebilir'); return; }
selectedFile = f;
el('file-name').textContent = f.name;
el('file-size').textContent = f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : (f.size / 1024).toFixed(1) + ' KB';
el('file-info').classList.remove('hidden');
el('btn-preview').disabled = false;
el('step-preview').classList.add('hidden');
el('step-result').classList.add('hidden');
}

window.clearFile = function () {
selectedFile = null; fileInput.value = '';
el('file-info').classList.add('hidden');
el('btn-preview').disabled = true;
};

const tween = { done: 0, total: 0, displayedDone: 0, raf: null };

function showProgress(title, sub) {
el('progress-section').classList.remove('hidden');
el('progress-title').textContent = title;
setSubText(sub || '');
el('progress-eta').textContent = '';
el('btn-cancel').classList.remove('hidden');
el('progress-icon-spinner').classList.remove('hidden');
el('progress-icon-check').classList.add('hidden');
el('progress-pulse').classList.remove('hidden');
el('progress-bar').classList.add('bg-blue-500');
el('progress-bar').classList.remove('bg-green-500');
tween.displayedDone = 0;
setProgress(0, 0, true);
}

function setProgress(done, total, instant = false) {
tween.total = total;
tween.done  = done;
if (instant) {
tween.displayedDone = done;
paintProgress();
return;
}
if (!tween.raf) animateProgress();
}

function animateProgress() {
const step = () => {
const diff = tween.done - tween.displayedDone;
if (Math.abs(diff) < 0.5) {
tween.displayedDone = tween.done;
paintProgress();
tween.raf = null;
return;
}
tween.displayedDone += diff * 0.18;
paintProgress();
tween.raf = requestAnimationFrame(step);
};
tween.raf = requestAnimationFrame(step);
}

function paintProgress() {
const total = tween.total;
const shown = Math.round(tween.displayedDone);
const pct = total > 0 ? Math.min(100, Math.round((shown / total) * 100)) : 0;
el('progress-bar').style.width = pct + '%';
el('progress-count').textContent = shown + ' / ' + total;
el('progress-pct').textContent   = pct + '%';
}

function setSubText(s) { el('progress-sub-text').textContent = s; }
function hideProgress() { el('progress-section').classList.add('hidden'); }

function doneProgress(title) {
el('progress-title').textContent = title;
el('progress-icon-spinner').classList.add('hidden');
el('progress-icon-check').classList.remove('hidden');
el('progress-pulse').classList.add('hidden');
el('btn-cancel').classList.add('hidden');
el('progress-eta').textContent = '';
el('progress-bar').style.width = '100%';
el('progress-bar').classList.replace('bg-blue-500', 'bg-green-500');
tween.displayedDone = tween.done = tween.total;
paintProgress();
}

window.iptalEt = function () {
const bitir = function () {
importAborted = true;
if (abortCtl) abortCtl.abort();
};
if (typeof window.confirmDialog === 'function') {
window.confirmDialog({
title: 'İşlem iptal edilsin mi?',
message: calisiyor && kuyruk === 'aktar'
? 'Şimdiye kadar kaydedilen sözleşmeler kalır. Kalanı daha sonra devam ettirebilirsiniz.'
: 'Dosya okuma işlemi durdurulur.',
type: 'warning',
confirmText: 'İptal et',
cancelText: 'Vazgeç',
onConfirm: bitir,
});
} else {
bitir();
}
};

async function jsonGet(url) {
const r = await fetch(url, { headers: authHeaders(), signal: abortCtl ? abortCtl.signal : undefined });
let j = null;
try { j = await r.json(); } catch (e) { j = null; }
return { ok: r.ok, status: r.status, json: j };
}

window.startPreview = async function () {
if (!selectedFile || calisiyor) return;
if (window.duzlemFormHata) window.duzlemFormHata.temizle(el('step-upload'));
AK.durumSil(localStorage);
el('resume-bar').classList.add('hidden');

session = null; parcaSayisi = 0; toplamKayit = 0; gosterilenParca = 0; gosterilen = 0;
Object.keys(satirOnbellek).forEach(k => delete satirOnbellek[k]);
el('preview-tbody').innerHTML = '';
el('step-preview').classList.add('hidden');
el('step-result').classList.add('hidden');
el('btn-preview').disabled = true;

importAborted = false;
abortCtl = new AbortController();
calisiyor = true;
kuyruk = 'oku';
showProgress('Dosya yükleniyor...', 'Excel dosyası gönderiliyor');

const fd = new FormData();
fd.append('file', selectedFile);

let parseRes;
try {
const res = await fetch('/api/isg-excel/parse', { method: 'POST', headers: authHeaders(), body: fd, signal: abortCtl.signal });
parseRes = await res.json();
} catch (e) {
calisiyor = false;
hideProgress();
el('btn-preview').disabled = false;
if (!importAborted) toastr.error('Bağlantı hatası');
return;
}

if (!parseRes.success) {
calisiyor = false;
hideProgress();
el('btn-preview').disabled = false;
if (parseRes.errors && typeof parseRes.errors === 'object' && window.duzlemFormHata) {
const yuklemeAlani = el('step-upload');
window.duzlemFormHata.temizle(yuklemeAlani);
window.duzlemFormHata.goster(yuklemeAlani, parseRes.errors, { toast: false });
}
toastr.error(parseRes.message || 'Dosya okunamadı');
return;
}

session = parseRes.session;
const baslangic = Date.now();
el('progress-title').textContent = 'Dosya okunuyor...';
let durum = null;
let hataSayac = 0;

while (!importAborted) {
let s;
try {
s = await jsonGet('/api/isg-excel/parse-status?session=' + encodeURIComponent(session));
} catch (e) {
if (importAborted) break;
hataSayac++;
if (hataSayac >= 5) { durum = { durum: 'hata', mesaj: 'Bağlantı hatası' }; break; }
await bekle(1500);
continue;
}
hataSayac = 0;
if (!s.json || !s.json.success) { durum = { durum: 'hata', mesaj: (s.json && s.json.message) || 'Önizleme oturumu bulunamadı' }; break; }
durum = s.json;
const toplam = Math.max(durum.tahmini_toplam || 0, durum.okunan || 0);
setProgress(durum.okunan || 0, toplam);
setSubText(durum.durum === 'kuyrukta' ? 'Sırada bekliyor' : (durum.okunan || 0) + ' satır okundu');
el('progress-eta').textContent = AK.kalanSureMetni(durum.okunan || 0, toplam, Date.now() - baslangic);
if (durum.durum === 'bitti' || durum.durum === 'hata') break;
await bekle(1000);
}

if (importAborted) {
calisiyor = false;
hideProgress();
el('btn-preview').disabled = false;
toastr.info('Dosya okuma iptal edildi');
return;
}

if (!durum || durum.durum !== 'bitti') {
calisiyor = false;
hideProgress();
el('btn-preview').disabled = false;
toastr.error((durum && durum.mesaj) || 'Dosya okunamadı');
if (durum && durum.basliklar) toastr.warning('Başlıklar: ' + durum.basliklar.slice(0, 8).join(' · '));
return;
}

toplamKayit = durum.toplam;
parcaSayisi = durum.parca_sayisi;
el('stat-total').textContent  = toplamKayit;
el('stat-new').textContent    = durum.yeni;
el('stat-update').textContent = durum.guncellenecek;
el('step-preview').classList.remove('hidden');

setProgress(toplamKayit, toplamKayit, true);
doneProgress('Önizleme hazır — ' + toplamKayit + ' kayıt');
await sonrakiParcayiGoster();
el('btn-import').disabled = false;
el('btn-preview').disabled = false;
calisiyor = false;
el('step-preview').scrollIntoView({ behavior: 'smooth', block: 'start' });
setTimeout(hideProgress, 350);
};

async function parcaGetir(i) {
if (satirOnbellek[i]) return satirOnbellek[i];
const r = await jsonGet('/api/isg-excel/parse-chunk?session=' + encodeURIComponent(session) + '&chunk=' + i);
if (!r.ok || !r.json || !r.json.success) {
const e = new Error((r.json && r.json.message) || 'Veri okuma hatası');
e.kalici = r.status === 404;
throw e;
}
return r.json.data;
}

async function sonrakiParcayiGoster() {
if (gosterilenParca >= parcaSayisi) return;
let veri;
try { veri = await parcaGetir(gosterilenParca); } catch (e) { toastr.error(e.message); return; }
appendRows(veri);
gosterilen += veri.length;
gosterilenParca++;
guncelleDahaFazla();
}

function guncelleDahaFazla() {
const kalan = toplamKayit - gosterilen;
if (kalan > 0) {
el('remaining-count').textContent = kalan;
el('load-more-bar').classList.remove('hidden');
} else {
el('load-more-bar').classList.add('hidden');
}
}

window.loadMoreRows = async function () {
await sonrakiParcayiGoster();
};

function appendRows(data) {
const tbody = el('preview-tbody');
const html = data.map(r => {
const sc  = STATUS_MAP[r.status] || { label: r.status_raw || r.status, color: 'gray' };
const cls = COLOR_CLASSES[sc.color] || COLOR_CLASSES.gray;
const eqNames = (r.equipments || []).map(e => e.name).join(', ') || '-';
const badge = r.exists
? '<span class="px-2 py-0.5 text-[11px] font-medium rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">Güncelle</span>'
: '<span class="px-2 py-0.5 text-[11px] font-medium rounded-full bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">Yeni</span>';
return `<tr class="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors">
<td class="px-4 py-2 text-gray-400 text-[11px]">${r.row}</td>
<td class="px-4 py-2"><span class="font-mono text-[12px] font-bold bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded">${esc(r.contract_id)}</span></td>
<td class="px-4 py-2">
<div class="font-medium text-gray-900 dark:text-white max-w-[180px] truncate" title="${esc(r.company_title||'')}">${esc(r.company_title||'-')}</div>
<div class="text-[11px] text-gray-500 dark:text-gray-400">${esc(r.company_sgk_number||'')}</div>
</td>
<td class="px-4 py-2">
<div class="text-gray-900 dark:text-white">${esc(r.personnel_name||'-')}</div>
<div class="text-[11px] text-gray-500 dark:text-gray-400">${esc(r.personnel_tc||'')}</div>
</td>
<td class="px-4 py-2">
<div class="text-gray-900 dark:text-white">${esc(r.city||'-')}</div>
<div class="text-[11px] text-gray-500 dark:text-gray-400">${esc(r.danger_class||'')}</div>
</td>
<td class="px-4 py-2 whitespace-nowrap">
<div class="text-gray-900 dark:text-white">${fmtDate(r.start_date)}</div>
<div class="text-[11px] text-gray-500 dark:text-gray-400">${fmtDate(r.end_date)}</div>
</td>
<td class="px-4 py-2">
<span class="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full ${cls}">${esc(sc.label)}</span>
${r.status_raw && r.status_raw !== sc.label ? `<div class="text-[10px] text-gray-400 mt-0.5 max-w-[140px] truncate" title="${esc(r.status_raw)}">${esc(r.status_raw)}</div>` : ''}
</td>
<td class="px-4 py-2 max-w-[160px]">
<div class="text-[11px] text-gray-600 dark:text-gray-400 truncate" title="${esc(eqNames)}">${esc(eqNames)}</div>
</td>
<td class="px-4 py-2 text-center">${badge}</td>
</tr>`;
}).join('');
tbody.insertAdjacentHTML('beforeend', html);
}

async function parcaGonder(i, sonBekleyen) {
const veri = await parcaGetir(i);
const satirlar = veri.map(r => r.row);
satirOnbellek[i] = veri.map(r => ({ row: r.row }));
const res = await fetch('/api/isg-excel/save-chunk', {
method: 'POST',
headers: authHeaders({
'Content-Type': 'application/json',
'X-Tekrar-Izin': '1',
'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.content || '',
}),
body: JSON.stringify({ session: session, chunk: i, contracts: satirlar.map(n => ({ row: n })), is_last: i === sonBekleyen }),
signal: abortCtl.signal,
});
let r = null;
try { r = await res.json(); } catch (e) { r = null; }
if (!r) throw new Error('Geçersiz yanıt');
if (!res.ok && res.status === 422) r.kalici = true;
return r;
}

async function aktarimiYurut(tamamlanan, onceki) {
importAborted = false;
abortCtl = new AbortController();
calisiyor = true;
kuyruk = 'aktar';
el('btn-import').disabled = true;
el('step-preview').classList.add('hidden');
el('step-result').classList.add('hidden');
el('result-errors').classList.add('hidden');
el('result-csv').classList.add('hidden');

showProgress('Kayıt ediliyor...', toplamKayit + ' kayıt işlenecek');
const baslangic = Date.now();
const biten0 = tamamlanan.length;
let sonBekleyen = -1;
for (let i = 0; i < parcaSayisi; i++) { if (tamamlanan.indexOf(i) === -1) sonBekleyen = i; }

const toplamParca = parcaSayisi;
const ilkBiten = Math.min(toplamKayit, tamamlanan.length * 1000);
setProgress(ilkBiten, toplamKayit, true);

const sonuc = await AK.parcalariAktar({
parcaSayisi: parcaSayisi,
tamamlanan: tamamlanan,
gonder: (i) => parcaGonder(i, sonBekleyen),
parcaSatirlari: (i) => (satirOnbellek[i] || []).map(x => x.row),
iptalMi: () => importAborted,
ilerleme: function (p) {
const biten = Math.min(toplamKayit, p.biten * 1000);
setProgress(biten, toplamKayit);
const buSefer = Math.min(toplamKayit, (p.biten - biten0) * 1000);
setSubText(p.biten + ' / ' + toplamParca + ' parça');
el('progress-eta').textContent = AK.kalanSureMetni(buSefer, Math.max(buSefer, toplamKayit - ilkBiten), Date.now() - baslangic);
AK.durumKaydet(localStorage, {
session: session,
parcaSayisi: parcaSayisi,
toplam: toplamKayit,
tamamlanan: p.tamamlanan,
imported: (onceki.imported || 0) + p.toplam.imported,
updated: (onceki.updated || 0) + p.toplam.updated,
zaman: Date.now(),
});
},
});

calisiyor = false;
kuyruk = null;
sonuc.imported += onceki.imported || 0;
sonuc.updated += onceki.updated || 0;
sonuc.hatalar = (onceki.hatalar || []).concat(sonuc.hatalar);

const ozet = AK.sonucOzeti(sonuc);
if (sonuc.iptal) {
AK.durumKaydet(localStorage, {
session: session,
parcaSayisi: parcaSayisi,
toplam: toplamKayit,
tamamlanan: sonuc.tamamlanan,
imported: sonuc.imported,
updated: sonuc.updated,
zaman: Date.now(),
});
} else if (sonuc.basarisiz.length === 0) {
AK.durumSil(localStorage);
} else {
AK.durumKaydet(localStorage, {
session: session,
parcaSayisi: parcaSayisi,
toplam: toplamKayit,
tamamlanan: sonuc.tamamlanan,
imported: sonuc.imported,
updated: sonuc.updated,
zaman: Date.now(),
});
}

if (ozet.basarili) {
setProgress(toplamKayit, toplamKayit, true);
doneProgress('Aktarım tamamlandı');
} else {
hideProgress();
}
setTimeout(function () {
if (ozet.basarili) hideProgress();
showResult(sonuc, ozet);
}, 200);
}

window.startImport = async function () {
if (!session || !parcaSayisi || calisiyor) return;
await aktarimiYurut([], {});
};

window.resumeImport = async function () {
const d = AK.durumOku(localStorage);
if (!d || calisiyor) { el('resume-bar').classList.add('hidden'); return; }
let s;
try {
s = await jsonGet('/api/isg-excel/parse-status?session=' + encodeURIComponent(d.session));
} catch (e) {
toastr.error('Bağlantı hatası');
return;
}
if (!s.json || !s.json.success || s.json.durum !== 'bitti') {
AK.durumSil(localStorage);
el('resume-bar').classList.add('hidden');
toastr.warning('Önizleme süresi dolmuş. Dosyayı yeniden seçip önizleyin; daha önce kaydedilenler güncellenir, tekrar eklenmez.');
return;
}
session = d.session;
parcaSayisi = d.parcaSayisi;
toplamKayit = d.toplam;
el('resume-bar').classList.add('hidden');
await aktarimiYurut(d.tamamlanan, { imported: d.imported, updated: d.updated });
};

window.discardResume = function () {
AK.durumSil(localStorage);
el('resume-bar').classList.add('hidden');
};

function showResult(sonuc, ozet) {
el('step-result').classList.remove('hidden');
el('step-result').scrollIntoView({ behavior: 'smooth', block: 'start' });

el('result-icon').textContent = ozet.basarili ? 'check_circle' : 'warning';
el('result-icon').className   = ozet.basarili
? 'material-icons text-6xl text-green-500 dark:text-green-400'
: 'material-icons text-6xl text-yellow-500 dark:text-yellow-400';
el('result-title').textContent = ozet.baslik;
el('result-stats').innerHTML  = `
<span class="px-4 py-2 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 rounded-lg font-medium">Yeni: ${sonuc.imported}</span>
<span class="px-4 py-2 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-200 rounded-lg font-medium">Güncellenen: ${sonuc.updated}</span>
${ozet.hata > 0 ? `<span class="px-4 py-2 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-200 rounded-lg font-medium">Aktarılamayan: ${ozet.hata}</span>` : ''}
`;
sonHatalar = sonuc.hatalar;
if (sonHatalar.length) {
const box = el('result-errors');
box.classList.remove('hidden');
box.innerHTML = '<p class="font-semibold mb-2">Hata Detayları:</p><ul class="list-disc list-inside space-y-1">'
+ sonHatalar.slice(0, 20).map(h => `<li>${h.satir !== '' ? 'Satır ' + esc(h.satir) + ': ' : ''}${esc(h.neden)}</li>`).join('')
+ (sonHatalar.length > 20 ? `<li>... ve ${sonHatalar.length - 20} hata daha (tümü için CSV indirin)</li>` : '')
+ '</ul>';
el('result-csv').classList.remove('hidden');
}
if (sonuc.iptal || sonuc.basarisiz.length) {
el('result-resume').classList.remove('hidden');
} else {
el('result-resume').classList.add('hidden');
}
}

window.hataIndir = function () {
if (!sonHatalar.length) return;
const blob = new Blob([AK.hataCsv(sonHatalar)], { type: 'text/csv;charset=utf-8' });
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = 'isg-katip-aktarilamayan-satirlar.csv';
document.body.appendChild(a);
a.click();
a.remove();
setTimeout(() => URL.revokeObjectURL(url), 1000);
};

window.resetAll = function () {
if (calisiyor) return;
clearFile();
session = null; parcaSayisi = 0; toplamKayit = 0; gosterilenParca = 0; gosterilen = 0; sonHatalar = [];
Object.keys(satirOnbellek).forEach(k => delete satirOnbellek[k]);
el('preview-tbody').innerHTML = '';
el('step-preview').classList.add('hidden');
el('step-result').classList.add('hidden');
el('load-more-bar').classList.add('hidden');
el('result-errors').classList.add('hidden');
el('result-csv').classList.add('hidden');
el('result-resume').classList.add('hidden');
el('progress-bar').classList.replace('bg-green-500', 'bg-blue-500');
hideProgress();
window.scrollTo({ top: 0, behavior: 'smooth' });
};

function esc(str) {
return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function fmtDate(d) {
if (!d) return '<span class="text-gray-400">-</span>';
try { return new Date(d).toLocaleDateString('tr-TR'); } catch { return d; }
}

const bekleyen = AK.durumOku(localStorage);
if (bekleyen) {
el('resume-text').textContent = 'Yarım kalan bir aktarım var: ' + bekleyen.tamamlanan.length + ' / ' + bekleyen.parcaSayisi + ' parça tamamlandı.';
el('resume-bar').classList.remove('hidden');
}
}
