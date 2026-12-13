/* eslint-disable */
// @ts-nocheck
/* Orijinal iş emri detay sayfa betikleri (fc.duzlem.io, birebir): iki satır içi betik + gonderimler.js + etiket-arka-plan.js + report-label-actions.js.
   Değişenler: workOrderData / CURRENT_USER_ID / WORK_ORDER_ID parametreyle gelir; DOMContentLoaded ve load dinleyicileri
   (sayfa zaten yüklü olduğundan) tüm betikler çalıştıktan sonra sırayla çağrılır; mutlak fc.duzlem.io adresleri göreli yapıldı;
   satır içi onclick özniteliklerinin bulduğu üst düzey işlevler window'a bağlanır. */
export function ieDetayKur(workOrderData, CURRENT_USER_ID, WORK_ORDER_ID) {
const hazir = [], yukle = [];
/* ── satır içi betik 1 ── */
yukle.push(function () {
let ileti = null;
try { ileti = JSON.parse(sessionStorage.getItem('is_emri_ileti') || 'null'); sessionStorage.removeItem('is_emri_ileti'); } catch (_) { ileti = null; }
if (!ileti || typeof toastr === 'undefined') { return; }
if (ileti.basari) { toastr.success(String(ileti.basari)); }
if (ileti.kapasite) { toastr.error(String(ileti.kapasite), 'Kapasite Uyarısı', { timeOut: 8000, extendedTimeOut: 4000 }); }
});


function sonrakiDoldurulacakRapor(reports, meId) {
if (meId == null) return null;
return (Array.isArray(reports) ? reports : [])
.filter(r => r && Number(r.assigned_user_id) === Number(meId)
&& r.result === 'pending' && r.approval_status === 'draft' && r.report_template_id)
.sort((a, b) => Number(a.id) - Number(b.id))[0] || null;
}

hazir.push(function() {
function renderWorkOrder(wo) {
document.getElementById('woNumber').textContent = wo.work_order_number;
document.getElementById('woCompany').textContent = wo.company ? wo.company.name : '-';

document.getElementById('woStatusBadge').innerHTML = (wo.progress_status_badge || '') + (wo.result_badge || '');
document.getElementById('breadcrumb-wo-number').textContent = wo.work_order_number;


const gonderBtn = document.getElementById('sendReportsBtn');   // 02.12: gönderim izni yoksa düğme sayfada yok
if (wo.is_ready && gonderBtn) {
gonderBtn.classList.remove('hidden');
gonderBtn.classList.add('inline-flex');
document.getElementById('sendModalSubtitle').textContent = wo.work_order_number + ' — ' + (wo.company ? wo.company.name : '');
}


const ref = document.referrer || '';
const woSrc = document.getElementById('breadcrumb-wo-source');
if (woSrc && ref.includes('/my-work-orders')) {
woSrc.href = '/admin/work-orders/my';
woSrc.textContent = 'Benim İş Emirlerim';
}


document.getElementById('infoCompany').innerHTML = wo.company
? esc(wo.company.name) + (wo.branch ? `<span class="block text-[10px] text-text-muted dark:text-gray-400 mt-0.5">${wo.branch.is_headquarters ? '🏢 Merkez' : '🏪 Alt Şube'} · ${esc(wo.branch.name)}</span>` : '')
: '-';
document.getElementById('infoDate').textContent = formatDate(wo.work_order_date);
document.getElementById('infoPersonnel').textContent = (wo.assigned_users || []).length + ' kişi';
document.getElementById('infoProgress').textContent = '%' + (wo.completion_percentage || 0);
document.getElementById('progressBar').style.width = (wo.completion_percentage || 0) + '%';

document.getElementById('detailNumber').textContent = wo.work_order_number;
document.getElementById('detailCompany').textContent = wo.company ? wo.company.name : '-';


if (wo.branch) {
document.getElementById('detailBranchRow').classList.remove('hidden');
const isHq = !!wo.branch.is_headquarters;
const badgeCls = isHq
? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300';
document.getElementById('detailBranch').innerHTML = `
<span>${esc(wo.branch.name)}</span>
<span class="inline-flex items-center gap-0.5 ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded-full ${badgeCls}">${isHq ? 'MERKEZ' : 'ALT ŞUBE'}</span>`;
}

document.getElementById('detailOfficial').textContent = wo.company_official ? wo.company_official.name : '-';
document.getElementById('detailDate').textContent = formatDate(wo.work_order_date);
document.getElementById('detailStartDate').textContent = formatDateTime(wo.start_date);
document.getElementById('detailEndDate').textContent = formatDateTime(wo.end_date);
document.getElementById('detailCompletedDate').textContent = wo.completed_date ? formatDate(wo.completed_date) : '-';
document.getElementById('detailCreator').textContent = wo.creator ? wo.creator.name : '-';

if (wo.offer_id && wo.offer) {
document.getElementById('detailOfferRow').classList.remove('hidden');
document.getElementById('detailOffer').innerHTML = `<a href="/admin/offers/${wo.offer_id}" class="inline-block py-1.5 hover:underline">${wo.offer.offer_number || 'Teklif #' + wo.offer_id}</a>`;
}

if (wo.notes) {
document.getElementById('notesSection').classList.remove('hidden');
document.getElementById('detailNotes').textContent = wo.notes;
}

const inspectionAddress = (wo.inspection_address || '').trim();
document.getElementById('detailInspectionAddress').textContent = inspectionAddress || '—';
if (inspectionAddress) {
const mapLink = document.getElementById('addressMapLink');
mapLink.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(inspectionAddress);
mapLink.classList.remove('hidden');
mapLink.classList.add('inline-flex');
}

renderPersonnel(wo.assigned_users || []);

renderReports(wo.reports || []);
}

function renderPersonnel(users) {
const container = document.getElementById('personnelList');
if (users.length === 0) {
container.innerHTML = '<p class="text-sm text-text-muted">Personel atanmamış</p>';
return;
}
container.innerHTML = users.map(u => `
<div class="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-100">

<div class="w-8 h-8 rounded-full bg-brand-50 dark:bg-blue-900/60 flex items-center justify-center text-blue-600 dark:text-blue-200 font-bold text-xs">
${esc((u.name || '?').charAt(0).toUpperCase())}
</div>
<div class="flex-1">
<div class="text-sm font-medium text-text-primary">${esc(u.name)}</div>
<div class="text-xs text-text-muted">${esc(u.email)}</div>
</div>
${u.contract_id ? `
<div class="flex items-center gap-1 px-2 py-1 bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700 rounded-md">
<i class="material-icons text-[14px] text-purple-500 dark:text-purple-400" aria-hidden="true">badge</i>
<span class="text-xs font-mono text-purple-700 dark:text-purple-300">${esc(u.contract_id)}</span>
</div>
` : ''}
</div>
`).join('');
}

function renderReports(reports) {
document.getElementById('reportsCount').textContent = reports.length;
const tbody = document.getElementById('reportsBody');

const sonrakiBtn = document.getElementById('nextReportBtn');
if (sonrakiBtn) {
const sonraki = sonrakiDoldurulacakRapor(reports, CURRENT_USER_ID);
sonrakiBtn.classList.toggle('hidden', !sonraki);
sonrakiBtn.classList.toggle('inline-flex', !!sonraki);
if (sonraki) sonrakiBtn.href = '/admin/reports/' + encodeURIComponent(sonraki.id) + '/form';
}

if (reports.length === 0) {
tbody.innerHTML = `<tr><td colspan="7" class="px-4 py-12 text-center text-text-muted">
<i class="material-icons text-4xl mb-2 opacity-50 dark:opacity-80" aria-hidden="true">fact_check</i>
<p>Henüz rapor bulunmuyor</p></td></tr>`;
updateBulkSelectedCount();
return;
}

tbody.innerHTML = reports.map(r => {
const resultBadge = getResultBadge(r.result);

const assignedUser = r.assigned_user ? esc(r.assigned_user.name) : '<span class="text-text-muted">-</span>';
return `
<tr class="hover:bg-surface-100">
<td class="px-4 py-3">
<input type="checkbox" aria-label="Rapor seç: ${esc(r.report_number)}" class="report-select-cb w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer dark:text-blue-400 dark:border-slate-500" value="${r.id}" onchange="onReportCheckboxChange()">
</td>
<td class="px-4 py-3">
<span class="text-sm font-medium text-brand-600 dark:text-brand-400">${esc(r.report_number)}</span>

<div class="md:hidden mt-1 space-y-0.5 text-[11px] text-text-secondary">
<div class="break-words">${esc(r.name)}</div>
<div>Adet: ${esc(r.quantity)} · ${assignedUser}</div>
<div class="sm:hidden pt-0.5">${resultBadge}</div>
</div>
</td>
<td class="hidden md:table-cell px-4 py-3">
<div class="text-sm font-medium text-text-primary">${esc(r.name)}</div>
${r.service_code ? `<div class="text-xs text-gray-500 dark:text-gray-400">${esc(r.service_code)}</div>` : ''}
</td>
<td class="hidden lg:table-cell px-4 py-3 text-left text-sm text-text-secondary">${esc(r.quantity)}</td>
<td class="hidden lg:table-cell px-4 py-3 text-left text-sm">${assignedUser}</td>
<td class="hidden sm:table-cell px-4 py-3 text-left">${resultBadge}</td>
<td class="sticky right-0 z-[1] bg-surface-0 px-4 py-3 text-center">
<button onclick="viewReport(${r.id})" aria-label="Rapor detayı" class="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900 rounded dark:text-blue-400" title="Detay">
<i class="material-icons text-[20px]" aria-hidden="true">visibility</i>
</button>
</td>
</tr>`;
}).join('');

updateBulkSelectedCount();
}

function getResultBadge(result) {
const badges = {
'pending': '<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200"><i class="material-icons text-[14px]" aria-hidden="true">hourglass_empty</i>Beklemede</span>',
'suitable': '<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-success-50 text-green-800 dark:text-green-200"><i class="material-icons text-[14px]" aria-hidden="true">check_circle</i>Uygun</span>',
'unsuitable': '<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200"><i class="material-icons text-[14px]" aria-hidden="true">cancel</i>Uygun Değil</span>',
'conditional': '<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-200"><i class="material-icons text-[14px]" aria-hidden="true">warning</i>Şartlı Uygun</span>',
};
return badges[result] || badges['pending'];
}

window.viewReport = function(reportId) {
if (!reportId) return;
window.location.href = '/admin/reports/' + reportId;
};

function formatDate(dateStr) {
if (!dateStr) return '-';
const d = new Date(dateStr);
return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(dateStr) {
if (!dateStr) return '-';
const d = new Date(dateStr);
return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' +
d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

renderWorkOrder(workOrderData);
});
/* ── satır içi betik 2 ── */
const token = localStorage.getItem('token');
let recipients = [];


window.downloadWoPdf = async function(endpoint, fileLabel) {
const btnId = endpoint === 'field-form-pdf' ? 'fieldFormBtn' : null;
const btn = btnId ? document.getElementById(btnId) : null;
const originalHtml = btn ? btn.innerHTML : null;
if (btn) { btn.disabled = true; btn.innerHTML = '<i class="material-icons text-base mr-2 animate-spin" aria-hidden="true">autorenew</i>Hazırlanıyor...'; }
try {
const res = await fetch(`/api/work-orders/${WORK_ORDER_ID}/${endpoint}`, {
headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/pdf' }
});
if (!res.ok) {
let msg = 'PDF oluşturulamadı.';
try { const j = await res.json(); msg = j.message || msg; } catch (e) {}
throw new Error(msg);
}
const blob = await res.blob();
const url = window.URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = `is-emri-${WORK_ORDER_ID}-${fileLabel}.pdf`;
document.body.appendChild(a);
a.click();
a.remove();
window.URL.revokeObjectURL(url);
if (typeof toastr !== 'undefined') toastr.success('PDF indirildi.');
} catch (e) {
console.error(e);
if (typeof toastr !== 'undefined') toastr.error(e.message || 'Bağlantı hatası.');
} finally {
if (btn) { btn.disabled = false; btn.innerHTML = originalHtml; }
}
};


window.tumRaporlariBirlestir = function() {
confirmDialog({
title: 'Tüm raporları birleştir',
message: 'Bu işlem tek seferliktir: iş emrindeki hazır raporların tamamı tek bir PDF dosyasında birleştirilir. '
+ 'Birleşik dosyada elektronik imza geçerli değildir; yalnız görüntüleme ve yazdırma içindir. '
+ 'Dosya sistemde saklanmaz, her seferinde yeniden hazırlanır.',
type: 'info',
confirmText: 'Birleştir ve İndir',
cancelText: 'Vazgeç',
onConfirm: async () => {
const btn = document.getElementById('birlesikPdfBtn');
const eski = btn ? btn.innerHTML : null;
if (btn) { btn.disabled = true; btn.innerHTML = '<i class="material-icons text-base mr-2 animate-spin" aria-hidden="true">autorenew</i>Birleştiriliyor...'; }
try {
const res = await fetch(`/api/work-orders/${WORK_ORDER_ID}/download-reports-merged-pdf`, {
headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/pdf' }
});
if (!res.ok) {
let msg = 'Raporlar birleştirilemedi.';
try { const j = await res.json(); msg = j.message || msg; } catch (e) {}
throw new Error(msg);
}
const atlanan = parseInt(res.headers.get('X-Atlanan-Rapor') || '0', 10);
const blob = await res.blob();
const url = window.URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = `is-emri-${WORK_ORDER_ID}-tum-raporlar.pdf`;
document.body.appendChild(a);
a.click();
a.remove();
window.URL.revokeObjectURL(url);
if (typeof toastr !== 'undefined') {
toastr.success('Birleşik PDF indirildi.');
if (atlanan > 0) toastr.warning(`${atlanan} rapor PDF'i henüz hazır olmadığı için eklenmedi.`);
}
} catch (e) {
if (typeof toastr !== 'undefined') toastr.error(e.message || 'Bağlantı hatası.');
} finally {
if (btn) { btn.disabled = false; btn.innerHTML = eski; }
}
},
});
};


window.openSendReportsModal = async function(onceden) {
const hazirAlicilar = Array.isArray(onceden) ? onceden.filter(e => typeof e === 'string' && e) : [];
recipients = hazirAlicilar.slice();
renderTags();
const _kapsamTumu = document.querySelector('input[name="sendKapsam"][value="tumu"]');
if (_kapsamTumu) _kapsamTumu.checked = true;
document.getElementById('includeSummary').checked = true;
document.getElementById('sendReportsModal').classList.remove('hidden');
document.getElementById('sendReportsModal').classList.add('flex');


try {
const res = await fetch(`/api/work-orders/${WORK_ORDER_ID}/suggested-emails`, {
headers: { 'Authorization': 'Bearer ' + token }
});
const data = await res.json();
if (data.success && data.data.length > 0) {
data.data.forEach(item => {
if (!hazirAlicilar.length && item.email && !recipients.includes(item.email)) recipients.push(item.email);
});
renderTags();
const list = document.getElementById('suggestedEmailsList');
list.innerHTML = data.data.map(item => `
<button onclick="addSuggestedEmail('${esc(item.email)}')"
class="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors">
<span class="material-icons text-[12px]" aria-hidden="true">add</span>
${esc(item.label)}
</button>
`).join('');
document.getElementById('suggestedEmails').classList.remove('hidden');
}
} catch(e) {}
};

window.closeSendReportsModal = function() {
_sayiOnayli = false;
document.getElementById('sendReportsModal').classList.add('hidden');
document.getElementById('sendReportsModal').classList.remove('flex');
};

window.addSuggestedEmail = function(email) {
if (!recipients.includes(email)) {
recipients.push(email);
renderTags();
}
};


function alicilariEkle(metin) {
const gecersiz = [];
String(metin || '').split(/[\s,;]+/).forEach(p => {
p = p.trim().replace(/^<|>$/g, '').toLowerCase();
if (!p) return;
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p)) { gecersiz.push(p); return; }
if (!recipients.includes(p)) recipients.push(p);
});
renderTags();
if (gecersiz.length) toastr.warning('Geçersiz e-posta: ' + gecersiz.join(', '));
return gecersiz.join(', ');
}
function aliciGirdisiniAl() {
const g = document.getElementById('recipientInput');
if (g && g.value.trim() !== '') g.value = alicilariEkle(g.value);
}
document.getElementById('recipientInput').addEventListener('blur', aliciGirdisiniAl);
document.getElementById('recipientInput').addEventListener('paste', function (e) {
const yapisan = e.clipboardData ? e.clipboardData.getData('text') : '';
if (!/[\s,;]/.test(yapisan)) return;
e.preventDefault();
this.value = alicilariEkle(this.value + ' ' + yapisan);
});

window.handleRecipientInput = function(e) {
if (e.key === 'Enter' || e.key === ',' || e.key === ';') {
e.preventDefault();
e.target.value = alicilariEkle(e.target.value);
} else if (e.key === 'Backspace' && e.target.value === '' && recipients.length > 0) {
recipients.pop();
renderTags();
}
};

function renderTags() {
const container = document.getElementById('recipientTags');
const input = document.getElementById('recipientInput');
container.querySelectorAll('.recipient-tag').forEach(t => t.remove());
recipients.forEach((email, i) => {
const tag = document.createElement('span');
tag.className = 'recipient-tag inline-flex items-center gap-1 px-2 py-0.5 bg-success-50 text-green-800 dark:text-green-200 text-xs rounded-full';
tag.innerHTML = `${esc(email)} <button type="button" onclick="removeRecipient(${i})" class="hover:text-red-600 dark:hover:text-red-400"><span class="material-icons text-[12px]" aria-hidden="true">close</span></button>`;
container.insertBefore(tag, input);
});
}

window.removeRecipient = function(i) {
recipients.splice(i, 1);
renderTags();
};

let _sayiOnayli = false;   // "rapor sayısı eksik" uyarısı onaylandı mı (başarıdan sonra sıfırlanır)
window.submitSendReports = async function(force = false) {
aliciGirdisiniAl();   // Enter'lanmamış yazılı adres(ler) de gider
if (recipients.length === 0) {
toastr.warning('En az bir alıcı e-posta adresi ekleyin.');
if (window.duzlemFormHata) window.duzlemFormHata.alan(document.getElementById('sendReportsModal'), 'recipientInput', 'En az bir alıcı e-posta adresi ekleyin.');
return;
}

const btn = document.getElementById('sendReportsSubmitBtn');
btn.disabled = true;
btn.innerHTML = '<span class="material-icons text-base animate-spin" aria-hidden="true">sync</span> Gönderiliyor...';

try {
const res = await fetch(`/api/work-orders/${WORK_ORDER_ID}/send-reports`, {
method: 'POST',
headers: {
'Authorization': 'Bearer ' + token,
'Content-Type': 'application/json',
'Accept': 'application/json',
},
body: JSON.stringify({
recipients,
include_summary: document.getElementById('includeSummary').checked,
kapsam: (document.querySelector('input[name="sendKapsam"]:checked') || {}).value || 'tumu',
force: !!force,
sayi_kontrolu: true,
sayi_onay: _sayiOnayli,
}),
});
const data = await res.json();
if (res.ok && data.success) {
_sayiOnayli = false;
closeSendReportsModal();
toastr.success(data.message || 'Raporlar başarıyla gönderildi.');
} else if (res.status === 422 && data.requires_count_confirmation) {

confirmDialog({
title: 'Rapor sayısı eksik',
message: data.message,
type: 'warning',
confirmText: 'Yine de Gönder',
cancelText: 'Vazgeç',
onConfirm: () => { _sayiOnayli = true; submitSendReports(!!force); }
});
} else if (res.status === 422 && data.requires_confirmation) {

showUnapprovedContractsModal(data.unapproved_contracts || [], data.message);
} else if (!(res.status === 422 && data.errors && typeof data.errors === 'object' && Object.keys(data.errors).length > 0)) {

toastr.error(data.message || 'Gönderim sırasında bir hata oluştu.');
}
} catch(e) {
toastr.error('Gönderim sırasında bir hata oluştu.');
} finally {
btn.disabled = false;
btn.innerHTML = '<span class="material-icons text-base" aria-hidden="true">send</span> Gönder';
}
};

window.showUnapprovedContractsModal = function(contracts, message) {
const list = document.getElementById('unapprovedContractsList');
list.innerHTML = contracts.map(c => {
const personnelBadge = c.personnel_approved
? '<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full bg-success-50/30 text-green-700 dark:text-green-300"><span class="material-icons text-[12px]" aria-hidden="true">check_circle</span>Personel onaylı</span>'
: '<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full bg-warning-50/30 text-amber-700 dark:text-amber-300"><span class="material-icons text-[12px]" aria-hidden="true">pending</span>Personel onayı bekliyor</span>';
const companyBadge = c.company_approved
? '<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full bg-success-50/30 text-green-700 dark:text-green-300"><span class="material-icons text-[12px]" aria-hidden="true">check_circle</span>Firma onaylı</span>'
: '<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] rounded-full bg-warning-50/30 text-amber-700 dark:text-amber-300"><span class="material-icons text-[12px]" aria-hidden="true">pending</span>Firma onayı bekliyor</span>';
const statusLabel = c.status_label ? `<span class="text-[11px] text-text-muted">${esc(c.status_label)}</span>` : '';
return `
<div class="flex flex-col gap-1.5 p-3 border border-amber-200 dark:border-amber-700 rounded-lg bg-amber-50/50 dark:bg-amber-900/10">
<div class="flex items-center justify-between">
<span class="text-sm font-medium text-text-primary">Sözleşme: ${c.contract_id}</span>
${statusLabel}
</div>
<div class="flex flex-wrap gap-1.5">${personnelBadge}${companyBadge}</div>
</div>`;
}).join('');
if (message) {
document.getElementById('unapprovedContractsMessage').textContent = message;
}
document.getElementById('unapprovedContractsModal').classList.remove('hidden');
document.getElementById('unapprovedContractsModal').classList.add('flex');
};

window.closeUnapprovedContractsModal = function() {
document.getElementById('unapprovedContractsModal').classList.add('hidden');
document.getElementById('unapprovedContractsModal').classList.remove('flex');
};

window.confirmSendDespiteUnapproved = function() {
closeUnapprovedContractsModal();
submitSendReports(true);
};

document.getElementById('sendReportsModal').addEventListener('click', function(e) {
if (e.target === this) closeSendReportsModal();
});

function getSelectedReportIds() {
return Array.from(document.querySelectorAll('.report-select-cb:checked')).map(cb => parseInt(cb.value, 10));
}

function updateBulkSelectedCount() {
const all = document.querySelectorAll('.report-select-cb');
const n = getSelectedReportIds().length;
const badge = document.getElementById('bulkSelectedCount');
if (badge) badge.textContent = n;
const selectAll = document.getElementById('reportsSelectAll');
if (selectAll) {
selectAll.checked = all.length > 0 && n === all.length;
selectAll.indeterminate = n > 0 && n < all.length;
}
}

function toggleSelectAllReports(cb) {
document.querySelectorAll('.report-select-cb').forEach(c => { c.checked = cb.checked; });
updateBulkSelectedCount();
}

function onReportCheckboxChange() {
updateBulkSelectedCount();
}

window.openBulkEditModal = function() {
const ids = getSelectedReportIds();
if (ids.length === 0) {
toastr.warning('Lütfen en az bir rapor seçin.');
return;
}
document.getElementById('bulkModalCount').textContent = ids.length;
['insp', 'report', 'next', 'approver'].forEach(k => {
document.getElementById('be_' + k + '_on').checked = false;
toggleBulkField(k);
});
document.getElementById('be_insp_val').value = '';
document.getElementById('be_report_val').value = '';
document.getElementById('be_next_val').value = '';
invalidateBulkPreview();
loadApproverOptions();
document.getElementById('bulkEditModal').classList.remove('hidden');
document.getElementById('bulkEditModal').classList.add('flex');
};

window.closeBulkEditModal = function() {
document.getElementById('bulkEditModal').classList.add('hidden');
document.getElementById('bulkEditModal').classList.remove('flex');
};

function toggleBulkField(key) {
const on = document.getElementById('be_' + key + '_on').checked;
const wrap = document.getElementById('be_' + key + '_wrap');
if (wrap) wrap.classList.toggle('hidden', !on);
if (!on) {

const valEl = document.getElementById('be_' + key + '_val');
if (valEl && valEl.tagName !== 'SELECT') valEl.value = '';
}
invalidateBulkPreview();
}

function invalidateBulkPreview() {

const applyBtn = document.getElementById('bulkApplyBtn');
if (applyBtn) { applyBtn.classList.add('hidden'); applyBtn.classList.remove('inline-flex'); }
const area = document.getElementById('bulkPreviewArea');
if (area) area.classList.add('hidden');
const hint = document.getElementById('bulkPreviewHint');
if (hint) hint.classList.remove('hidden');
}

let approverOptionsLoaded = false;
async function loadApproverOptions() {
if (approverOptionsLoaded) return;
const sel = document.getElementById('be_approver_val');
try {
const res = await fetch('/api/work-orders/helpers/personnel', {
headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
});
const data = await res.json();
if (data.success && Array.isArray(data.data)) {
sel.innerHTML = '<option value="">— Personel seçin —</option>' +
data.data.map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('');
approverOptionsLoaded = true;
} else {
sel.innerHTML = '<option value="">Personel yüklenemedi</option>';
}
} catch (e) {
sel.innerHTML = '<option value="">Personel yüklenemedi</option>';
}
}

function collectBulkChanges() {
const changes = {};

const bulkHata = (alanId, mesaj) => {
toastr.warning(mesaj);
if (window.duzlemFormHata) window.duzlemFormHata.alan(document.getElementById('bulkEditModal'), alanId, mesaj);
return null;
};
if (window.duzlemFormHata) window.duzlemFormHata.temizle(document.getElementById('bulkEditModal'));
if (document.getElementById('be_insp_on').checked) {
const v = document.getElementById('be_insp_val').value;
if (!v) return bulkHata('be_insp_val', 'Muayene başlangıç tarihini girin.');
changes.inspection_start = v;
}
if (document.getElementById('be_report_on').checked) {
const v = document.getElementById('be_report_val').value;
if (!v) return bulkHata('be_report_val', 'Rapor tarihini girin.');
changes.report_date = v;
}
if (document.getElementById('be_next_on').checked) {
const v = document.getElementById('be_next_val').value;
if (!v) return bulkHata('be_next_val', 'Gelecek muayene tarihini girin.');
changes.next_inspection_date = v;
}
if (document.getElementById('be_approver_on').checked) {
const v = document.getElementById('be_approver_val').value;
if (!v) return bulkHata('be_approver_val', 'Onaylayacak kullanıcıyı seçin.');
changes.approver_user_id = parseInt(v, 10);
}
if (Object.keys(changes).length === 0) {
return bulkHata('be_insp_on', 'En az bir alanı işaretleyip değer girin.');
}
return changes;
}

const bulkStatusMeta = {
ok:        { label: 'Uygun',      cls: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' },
moved:     { label: 'Kaydırıldı', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200' },
no_slot:   { label: 'Yer yok',    cls: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' },
unchanged: { label: 'Değişmez',   cls: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200' },
};

window.runBulkPreview = async function() {
const ids = getSelectedReportIds();
if (ids.length === 0) { toastr.warning('Lütfen en az bir rapor seçin.'); return; }
const changes = collectBulkChanges();
if (!changes) return;

const btn = document.getElementById('bulkPreviewBtn');
const orig = btn.innerHTML;
btn.disabled = true;
btn.innerHTML = '<span class="material-icons text-base animate-spin" aria-hidden="true">sync</span> Hesaplanıyor...';
try {
const res = await fetch(`/api/work-orders/${WORK_ORDER_ID}/reports/bulk-reschedule/preview`, {
method: 'POST',
headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json', 'Accept': 'application/json' },
body: JSON.stringify({ report_ids: ids, ...changes }),
});
const data = await res.json();
if (!res.ok) {
const msg = data.message || (data.errors ? Object.values(data.errors)[0][0] : 'Önizleme başarısız.');

if (!(res.status === 422 && data.errors && typeof data.errors === 'object' && Object.keys(data.errors).length > 0)) toastr.error(msg);
return;
}
renderBulkPreview(data);

const applyBtn = document.getElementById('bulkApplyBtn');
applyBtn.classList.remove('hidden');
applyBtn.classList.add('inline-flex');
const hint = document.getElementById('bulkPreviewHint');
if (hint) hint.classList.add('hidden');
} catch (e) {
toastr.error('Önizleme sırasında hata oluştu.');
} finally {
btn.disabled = false;
btn.innerHTML = orig;
}
};

function renderBulkPreview(data) {
const rows = data.rows || [];
const s = data.summary || {};
const parts = [`${s.total || 0} rapor`];
if (s.moved) parts.push(`${s.moved} kaydırıldı`);
if (s.no_slot) parts.push(`${s.no_slot} yer yok`);
if (s.approved) parts.push(`${s.approved} onaylı (değişmez)`);
if (s.delivered) parts.push(`${s.delivered} teslim edilmiş (değişmez)`);
const applies = [];
if (s.applies) {
if (s.applies.report_date) applies.push('Rapor: ' + s.applies.report_date);
if (s.applies.next_inspection_date) applies.push('Gelecek: ' + s.applies.next_inspection_date);
if (s.applies.approver_name) applies.push('Onay: ' + s.applies.approver_name);
}
document.getElementById('bulkPreviewSummary').textContent = parts.join(' · ') + (applies.length ? ' | ' + applies.join(' · ') : '');

const amberCls = 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200';
document.getElementById('bulkPreviewBody').innerHTML = rows.map(r => {

let chipLabel, chipCls, chipIcon = '';
if (r.status === 'approved') {
chipLabel = 'Onaylı (değişmez)'; chipCls = bulkStatusMeta.unchanged.cls; chipIcon = 'lock';
} else if (r.status === 'delivered') {
chipLabel = 'Teslim edildi'; chipCls = bulkStatusMeta.unchanged.cls; chipIcon = 'lock';
} else if (r.status === 'no_slot') {
chipLabel = 'Yer yok'; chipCls = bulkStatusMeta.no_slot.cls; chipIcon = 'block';
} else if (r.is_filled === false) {
chipLabel = 'Doldurulmadı'; chipCls = amberCls; chipIcon = 'warning';
} else if (r.status === 'moved') {
chipLabel = 'Kaydırıldı'; chipCls = bulkStatusMeta.moved.cls; chipIcon = 'schedule';
} else {
chipLabel = 'Uygun'; chipCls = bulkStatusMeta.ok.cls; chipIcon = 'check';
}
let note = r.note || '';
if (r.is_filled === false && !note) note = 'Rapor henüz doldurulmadı.';
return `<tr class="${r.is_filled === false ? 'bg-amber-50/40 dark:bg-amber-900/10' : ''}">
<td class="px-2 py-1.5 font-medium text-brand-600 dark:text-brand-400">${esc(r.report_number || '-')}</td>
<td class="px-2 py-1.5 text-text-muted">${r.old_inspection_date || '—'}</td>
<td class="px-2 py-1.5 text-text-primary">${r.new_inspection_date || '—'}</td>
<td class="px-2 py-1.5">
<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium ${chipCls}">${chipIcon ? `<span class="material-icons text-[12px]" aria-hidden="true">${chipIcon}</span>` : ''}${chipLabel}</span>
${note ? `<div class="text-[10px] text-text-muted mt-0.5">${esc(note)}</div>` : ''}
</td>
</tr>`;
}).join('');
document.getElementById('bulkPreviewArea').classList.remove('hidden');
}

window.runBulkApply = async function() {
const ids = getSelectedReportIds();
if (ids.length === 0) { toastr.warning('Lütfen en az bir rapor seçin.'); return; }
const changes = collectBulkChanges();
if (!changes) return;

const btn = document.getElementById('bulkApplyBtn');
const orig = btn.innerHTML;
btn.disabled = true;
btn.innerHTML = '<span class="material-icons text-base animate-spin" aria-hidden="true">sync</span> Uygulanıyor...';
try {
const res = await fetch(`/api/work-orders/${WORK_ORDER_ID}/reports/bulk-reschedule`, {
method: 'POST',
headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Loading-Blocking': '1' },
body: JSON.stringify({ report_ids: ids, ...changes }),
});
const data = await res.json();
if (!res.ok) {
const msg = data.message || (data.errors ? Object.values(data.errors)[0][0] : 'İşlem başarısız.');

if (!(res.status === 422 && data.errors && typeof data.errors === 'object' && Object.keys(data.errors).length > 0)) toastr.error(msg);
btn.disabled = false; btn.innerHTML = orig;
return;
}
toastr.success(data.message || 'Raporlar güncellendi.');
if (Array.isArray(data.skipped_reports) && data.skipped_reports.length) {
const nedenler = { delivered: 'müşteriye teslim edilmiş', approved: 'onaylı', approver_invalid: 'onaylayıcı geçersiz' };
toastr.warning('Dokunulmayan raporlar: ' + data.skipped_reports.map(x => x.report_number + ' (' + (nedenler[x.reason] || x.reason) + ')').join(', '));
}
closeBulkEditModal();
setTimeout(() => window.location.reload(), (Array.isArray(data.skipped_reports) && data.skipped_reports.length) ? 4000 : 800);
} catch (e) {
toastr.error('İşlem sırasında hata oluştu.');
btn.disabled = false; btn.innerHTML = orig;
}
};

document.getElementById('bulkEditModal').addEventListener('click', function(e) {
if (e.target === this) closeBulkEditModal();
});


document.addEventListener('keydown', function(e) {
if (e.key !== 'Escape') return;
const acik = (id) => !document.getElementById(id).classList.contains('hidden');
if (acik('unapprovedContractsModal')) closeUnapprovedContractsModal();
else if (acik('sendReportsModal')) closeSendReportsModal();
else if (acik('bulkEditModal')) closeBulkEditModal();
});
Object.assign(window, { toggleSelectAllReports, onReportCheckboxChange, toggleBulkField, invalidateBulkPreview });
/* ── /js/pages/gonderimler.js ── */
(function(){"use strict";var kutu=document.getElementById("gonderimlerBolumu");if(!kutu)return;var durumYazisi=document.getElementById("gonderimlerDurum"),liste=document.getElementById("gonderimlerListe"),tur=kutu.getAttribute("data-gonderim-tur"),kayitId=kutu.getAttribute("data-kayit-id"),RENK={gonderildi:"text-success-700",gonderiliyor:"text-text-muted",hata:"text-red-600 dark:text-red-400"},ETIKET_YENIDEN="Yeniden gönder",BUTON_SINIF="inline-flex items-center gap-1 self-start rounded border border-surface-200 bg-surface-0 px-3 min-h-[36px] text-xs font-medium text-text-primary hover:bg-surface-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:opacity-50 disabled:cursor-not-allowed";function gonderilebilir(){if(tur==="teklif")return!!document.getElementById("offerHeaderMailBtn")&&typeof window.openSendEmailModal=="function";if(tur==="is_emri"){var d=document.getElementById("sendReportsBtn");return!!d&&!d.classList.contains("hidden")&&typeof window.openSendReportsModal=="function"}return!1}function yenidenGonder(alicilar){if(gonderilebilir())if(tur==="teklif"){var d=document.getElementById("offerHeaderMailBtn");window.openSendEmailModal(Number(kayitId),null,{offerNumber:d.getAttribute("data-offer-number")||"",companyName:d.getAttribute("data-company-name")||""},alicilar)}else window.openSendReportsModal(alicilar)}function butonYap(alicilar){var b=document.createElement("button");b.type="button",b.className=BUTON_SINIF,b.setAttribute("data-yeniden-gonder","1");var ikon=document.createElement("span");ikon.className="material-icons text-[16px]",ikon.setAttribute("aria-hidden","true"),ikon.textContent="replay",b.appendChild(ikon),b.appendChild(document.createTextNode(ETIKET_YENIDEN));var kilit=!1;return b.addEventListener("click",function(){if(!kilit){kilit=!0,b.disabled=!0;try{yenidenGonder(alicilar.slice())}finally{setTimeout(function(){kilit=!1,b.disabled=!1},1e3)}}}),b}function satirYap(s){var alicilarListe=Array.isArray(s.alicilar)?s.alicilar:[],li=document.createElement("li");li.className="py-3 flex flex-col gap-1 min-w-0 text-sm sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-4 sm:py-2";var durum=document.createElement("span");durum.className="font-semibold "+(RENK[s.durum]||"text-text-primary"),durum.textContent=s.durum_etiketi||"",li.appendChild(durum);var tarih=document.createElement("span");tarih.className="text-text-muted",tarih.textContent=s.tarih||"Şimdi",li.appendChild(tarih);var alicilar=document.createElement("span");if(alicilar.className="min-w-0 text-text-primary break-all",alicilar.textContent=alicilarListe.length?alicilarListe.join(", "):"",li.appendChild(alicilar),s.gonderen){var gonderen=document.createElement("span");gonderen.className="text-xs text-text-muted break-words",gonderen.textContent="Gönderen: "+s.gonderen,li.appendChild(gonderen)}if(s.durum==="hata"&&(tur==="teklif"||tur==="is_emri")){var buton=butonYap(alicilarListe);butonlar.push(buton),li.appendChild(buton)}return li}var butonlar=[];function gorunurlukGuncelle(){var ok=gonderilebilir();butonlar.forEach(function(b){b.classList.toggle("hidden",!ok)})}var izlenen=tur==="is_emri"?document.getElementById("sendReportsBtn"):null;izlenen&&typeof MutationObserver=="function"&&new MutationObserver(gorunurlukGuncelle).observe(izlenen,{attributes:!0,attributeFilter:["class"]}),fetch(kutu.getAttribute("data-gonderimler-url"),{headers:{Accept:"application/json","X-Requested-With":"XMLHttpRequest"},credentials:"same-origin"}).then(function(r){if(!r.ok)throw new Error("http");return r.json()}).then(function(j){var veri=j&&j.data||[];if(!veri.length){durumYazisi.textContent="Henüz e-posta gönderilmedi.";return}durumYazisi.textContent="",durumYazisi.classList.add("hidden"),veri.forEach(function(s){liste.appendChild(satirYap(s))}),gorunurlukGuncelle()}).catch(function(){durumYazisi.textContent="Gönderimler yüklenemedi."})})();
/* ── /js/pages/etiket-arka-plan.js ── */
(function(kok,fabrika){const api=fabrika();kok.EtiketArkaPlan=api})(typeof window<"u"?window:globalThis,function(){"use strict";function turBul(endpoint){return String(endpoint).indexOf("qr-codes")!==-1?"karekod":"etiket"}async function baslat(tur,idsStr,getir,ek){const istek=getir||((u,o)=>fetch(u,o));let yanit;try{yanit=await istek("/admin/reports/label-job",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json","X-Loading-Silent":"1"},body:JSON.stringify(Object.assign({tur,ids:String(idsStr||"")},ek||{}))})}catch{return{durum:"akis"}}const govde=await yanit.json().catch(()=>({}));return yanit.status===202&&govde&&govde.is_kimligi?{durum:"kuyrukta",is_kimligi:govde.is_kimligi}:yanit.status===429||yanit.status===503?{durum:"hata",mesaj:govde.message||"İşlem şu an başlatılamadı. Biraz sonra tekrar deneyin."}:{durum:"akis"}}async function hazirBekle(isKimligi,durumGetir2,secenek){secenek=secenek||{};const aralik=secenek.aralikMs??3e3,maks=secenek.maksYoklama??300,bekle=secenek.bekle||(ms=>new Promise(coz=>setTimeout(coz,ms)));let agHatasi=0;for(let i=0;i<maks;i++){await bekle(aralik);let yanit;try{yanit=await durumGetir2(isKimligi),agHatasi=0}catch{if(++agHatasi>=5)return{durum:"hata",mesaj:"Sunucuya ulaşılamadı. Bağlantınızı denetleyip tekrar deneyin."};continue}if(yanit&&yanit.durum==="hazir"&&yanit.url)return{durum:"hazir",url:yanit.url,dosya_adi:yanit.dosya_adi};if(!yanit||yanit.durum==="hata"||yanit.durum==="hazir")return{durum:"hata",mesaj:yanit&&yanit.message||"Etiketler hazırlanamadı."};secenek.ilerle&&secenek.ilerle(i+1,yanit)}return{durum:"bekliyor",mesaj:"Hâlâ hazırlanıyor; hazır olunca bu sayfadan tekrar deneyin."}}function asamaMetni(yanit){return yanit&&yanit.asama==="sirada"?"Sırada, hazırlanıyor… hazır olunca indirilecek.":"Hazırlanıyor… hazır olunca indirilecek."}async function durumGetir(isKimligi){const d=await fetch("/admin/reports/label-job/"+encodeURIComponent(isKimligi),{credentials:"same-origin",headers:{Accept:"application/json","X-Loading-Silent":"1"}}),v=await d.json().catch(()=>({}));return d.ok?v:{durum:"hata",message:v.message||"Etiketler hazırlanamadı."}}return{turBul,baslat,hazirBekle,durumGetir,asamaMetni}});
/* ── /js/pages/report-label-actions.js ── */
(function(){"use strict";var root=document.getElementById("wo-label-actions");if(!root)return;var btn=document.getElementById("wo-label-actions-btn"),menu=document.getElementById("wo-label-actions-menu"),scopeEl=document.getElementById("wo-label-actions-scope"),workOrderId=root.getAttribute("data-work-order-id");function ids(selectedOnly){var sel=selectedOnly?".report-select-cb:checked":".report-select-cb";return Array.prototype.map.call(document.querySelectorAll(sel),function(cb){return parseInt(cb.value,10)}).filter(function(n){return n>0})}function scope(){var sel=ids(!0);return sel.length?{ids:sel,selected:!0}:{ids:ids(!1),selected:!1}}function notify(msg){window.toastr&&window.toastr.warning(msg)}function refresh(){var s=scope();scopeEl.textContent=s.ids.length===0?"Bu iş emrinde rapor yok.":s.selected?s.ids.length+" seçili rapor":"Tüm raporlar ("+s.ids.length+")",Array.prototype.forEach.call(menu.querySelectorAll("[data-label-action]"),function(b){b.disabled=s.ids.length===0,b.classList.toggle("opacity-50",s.ids.length===0),b.classList.toggle("cursor-not-allowed",s.ids.length===0)})}function konumla(){typeof window.duzlemMenuKonumla=="function"&&(window.duzlemMenuKonumla(btn,menu),menu.style.zIndex="1000")}function open(){refresh(),konumla(),menu.classList.remove("hidden"),btn.setAttribute("aria-expanded","true")}window.addEventListener("scroll",function(){menu.classList.contains("hidden")||konumla()},{passive:!0,capture:!0}),window.addEventListener("resize",function(){menu.classList.contains("hidden")||konumla()});function close(){menu.classList.add("hidden"),btn.setAttribute("aria-expanded","false")}function streamDocDownload(idsStr,endpoint,defaultName,title){var modal=document.getElementById("labels-progress-modal"),bar=document.getElementById("labels-progress-bar"),msg=document.getElementById("labels-progress-msg"),countEl=document.getElementById("labels-progress-count"),titleEl=document.getElementById("labels-progress-title"),baseCls=" h-2 rounded-full transition-all duration-300";titleEl&&(titleEl.textContent=title),bar.style.width="0%",bar.className="bg-indigo-500"+baseCls,msg.textContent="Bağlanıyor...",countEl&&(countEl.textContent=""),modal.classList.remove("hidden");function setBar(pct,color){bar.style.width=pct+"%",color&&(bar.className=color+baseCls)}function closeModal(delay){setTimeout(function(){modal.classList.add("hidden"),bar.style.width="0%",bar.className="bg-indigo-500"+baseCls},delay)}var EAP=window.EtiketArkaPlan;if(!EAP){akisBaslat();return}EAP.baslat(EAP.turBul(endpoint),idsStr).then(function(k){if(k.durum==="akis"){akisBaslat();return}if(k.durum==="hata"){setBar(100,"bg-red-500"),msg.textContent=k.mesaj,closeModal(3500);return}return msg.textContent="Hazırlanıyor… hazır olunca indirilecek.",setBar(30),EAP.hazirBekle(k.is_kimligi,EAP.durumGetir,{ilerle:function(n,y){msg.textContent=EAP.asamaMetni(y)}}).then(function(s){if(s.durum!=="hazir"){setBar(100,s.durum==="bekliyor"?"bg-indigo-500":"bg-red-500"),msg.textContent=s.mesaj,closeModal(3500);return}setBar(100,"bg-emerald-500"),msg.textContent="Hazır! İndirme başlıyor...";var a=document.createElement("a");a.href=s.url,document.body.appendChild(a),a.click(),document.body.removeChild(a),closeModal(2e3)})});return;function akisBaslat(){var es=new EventSource(endpoint+"?ids="+idsStr);es.onmessage=function(e){var d=JSON.parse(e.data);if(d.type==="start")msg.textContent=d.message,setBar(5),countEl&&(countEl.textContent=d.total+" rapor");else if(d.type==="progress")setBar(d.pct),msg.textContent=d.message,countEl&&d.done&&d.total&&(countEl.textContent=d.done+" / "+d.total);else if(d.type==="done"){setBar(100,"bg-emerald-500"),msg.textContent=d.message,countEl&&(countEl.textContent=""),es.close();for(var bytes=atob(d.pdf),arr=new Uint8Array(bytes.length),i=0;i<bytes.length;i++)arr[i]=bytes.charCodeAt(i);var url=URL.createObjectURL(new Blob([arr],{type:"application/pdf"})),a=document.createElement("a");a.href=url,a.download=d.filename||defaultName,document.body.appendChild(a),a.click(),document.body.removeChild(a),URL.revokeObjectURL(url),closeModal(2e3)}else d.type==="error"&&(setBar(100,"bg-red-500"),msg.textContent=d.message,countEl&&(countEl.textContent=""),es.close(),closeModal(3e3))},es.onerror=function(){es.close(),setBar(100,"bg-red-500"),msg.textContent="Bağlantı hatası, lütfen tekrar deneyin.",countEl&&(countEl.textContent=""),closeModal(3e3)}}}function run(action){var s=scope();if(!s.ids.length){notify("Bu iş emrinde işlem yapılacak rapor yok.");return}var list=s.ids.join(",");action==="labels"?streamDocDownload(list,"/admin/reports/labels-progress","etiketler.pdf","Etiket PDF Oluşturuluyor"):action==="qr"?streamDocDownload(list,"/admin/reports/qr-codes-progress","karekodlar.pdf","Karekod PDF Oluşturuluyor"):action==="quick"&&(window.location.href=s.selected?"/admin/reports/quick-label?tur=reports&ids="+list:"/admin/reports/quick-label?tur=reports&work_order_id="+encodeURIComponent(workOrderId))}btn.addEventListener("click",function(e){e.stopPropagation(),menu.classList.contains("hidden")?open():close()}),menu.addEventListener("click",function(e){var b=e.target.closest("[data-label-action]");!b||b.disabled||(close(),run(b.getAttribute("data-label-action")))}),document.addEventListener("click",function(e){root.contains(e.target)||close()}),document.addEventListener("keydown",function(e){e.key==="Escape"&&close()})})();
hazir.forEach((f) => f());
yukle.forEach((f) => f());
}
