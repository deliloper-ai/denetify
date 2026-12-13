/* eslint-disable */
// @ts-nocheck
/* Orijinal isg-katip/show sayfa betiği birebir; Blade'in gömdüğü `contract` sabiti parametre olarak gelir. */
export function isgDetayKur(contract) {

(() => {
    try {
        const m = sessionStorage.getItem('dz_bekleyen_toast');
        if (m) { sessionStorage.removeItem('dz_bekleyen_toast'); if (window.toastr) toastr.success(m); }
    } catch (e) {}
})(); // orijinalde DOMContentLoaded; bileşen bağlanınca hemen çalışır

const statusLabels = {
    devam_eden: 'Devam Eden',
    guncellenmesi_gereken: 'Güncellenmesi Gereken',
    onay_bekleyen: 'Onay Bekleyen',
    sure_guncellemesi_onay_bekleyen: 'Süre Güncellemesi Onayı Bekleyen',
    asgari_sureden_fazla: 'Asgari Süreden Fazla Atanan',
    gecmis: 'Geçmiş',
    sonlandirilmis: 'Sonlandırılmış',
    iptal_edilen: 'İptal Edilen'
};

const statusColors = {
    devam_eden: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    guncellenmesi_gereken: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    onay_bekleyen: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    sure_guncellemesi_onay_bekleyen: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    asgari_sureden_fazla: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    gecmis: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200',
    sonlandirilmis: 'bg-gray-800 text-white dark:bg-gray-600 dark:text-gray-100',
    iptal_edilen: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
};

const equipmentLabels = {
    basincliKapVeTesisatSayisi: 'Basınçlı Kap ve Tesisat',
    kaldirmaVeIletmeEkipmanSayisi: 'Kaldırma ve İletme Ekipmanı',
    tesisatSayisi: 'Tesisat',
    tezgahSayisi: 'Tezgah',
    endustriyelRafVeKapiSayisi: 'Endüstriyel Raf ve Kapı',
    isMakineleriSayisi: 'İş Makineleri',
    lpgTankSayisi: 'LPG Tank',
    yuruyenMerdivenSayisi: 'Yürüyen Merdiven',
    krenSayisi: 'Kren',
    asiliErisimDonanimSayisi: 'Asılı Erişim Donanımı'
};

function formatDate(d) {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('tr-TR', { year: 'numeric', month: 'long', day: 'numeric' });
}

function infoRow(label, value) {
    return `
    <div class="flex flex-col sm:flex-row sm:items-center py-3 border-b border-gray-100 dark:border-gray-600 last:border-0">
        <span class="text-sm text-gray-500 dark:text-gray-400 sm:w-48 shrink-0">${esc(label)}</span>
        <span class="font-medium text-gray-900 dark:text-white mt-1 sm:mt-0">${value || '-'}</span>
    </div>`;
}

document.getElementById('contractTitle').innerHTML = `
    <i class="material-icons mr-2 text-[40px] leading-none" aria-hidden="true">smart_toy</i>
    Sözleşme #${esc(contract.contract_id)}
`;

document.getElementById('contractBadges').innerHTML = `
    <span class="px-3 py-1 text-xs font-semibold rounded-full ${statusColors[contract.status] || 'bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-200'}">
        ${statusLabels[contract.status] || esc(contract.status)}
    </span>
`;

document.getElementById('contractInfo').innerHTML =
    
    infoRow('Sözleşme ID', `<span class="font-mono bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded text-sm">${esc(contract.contract_id)}</span>`) +
    infoRow('Firma Ünvanı', esc(contract.company_title)) +
    infoRow('SGK Sicil No', contract.company_sgk_number ? `<span class="font-mono text-sm">${esc(contract.company_sgk_number)}</span>` : '-') +
    infoRow('İl', esc(contract.city)) +
    infoRow('Çalışan Sayısı', contract.worker_count != null ? esc(String(contract.worker_count)) : '-') +
    infoRow('Tehlike Sınıfı', esc(contract.danger_class)) +
    infoRow('NACE Kodu', contract.nace_code ? `<span class="font-mono text-sm">${esc(contract.nace_code)}</span>` : '-') +
    infoRow('Personel Adı', esc(contract.personnel_name)) +
    infoRow('Personel TC', contract.personnel_tc ? `<span class="font-mono text-sm">${esc(contract.personnel_tc)}</span>` : '-') +
    (contract.notes ? infoRow('Notlar', esc(contract.notes)) : '');

const statusColor = statusColors[contract.status] || 'bg-gray-100 text-gray-800 dark:bg-gray-900/40 dark:text-gray-200';
document.getElementById('statusInfo').innerHTML = `
    <div class="text-center py-2">
        <span class="inline-flex px-4 py-2 text-sm font-semibold rounded-full ${statusColor}">
            ${statusLabels[contract.status] || esc(contract.status)}
        </span>
    </div>
`;

const approvedBadge = '<span class="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"><span class="material-icons text-sm mr-1" aria-hidden="true">check_circle</span>Onaylandı</span>';
const pendingBadge = '<span class="inline-flex items-center px-3 py-1.5 text-sm font-medium rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"><span class="material-icons text-sm mr-1" aria-hidden="true">pending</span>Onay Bekleniyor</span>';

document.getElementById('approvalInfo').innerHTML = `
    <div class="space-y-4">
        <div class="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
            <span class="text-sm text-gray-600 dark:text-gray-300">Firma Onayı</span>
            ${contract.company_approved ? approvedBadge : pendingBadge}
        </div>
        <div class="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
            <span class="text-sm text-gray-600 dark:text-gray-300">Personel Onayı</span>
            ${contract.personnel_approved ? approvedBadge : pendingBadge}
        </div>
    </div>
`;

document.getElementById('dateInfo').innerHTML = `
    <div class="space-y-4">
        <div class="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
            <span class="text-sm text-gray-600 dark:text-gray-300">Başlangıç</span>
            <span class="font-medium text-gray-900 dark:text-white">${formatDate(contract.start_date)}</span>
        </div>
        <div class="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
            <span class="text-sm text-gray-600 dark:text-gray-300">Bitiş</span>
            <span class="font-medium text-gray-900 dark:text-white">${formatDate(contract.end_date)}</span>
        </div>
        <div class="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
            <span class="text-sm text-gray-600 dark:text-gray-300">Oluşturulma</span>
            <span class="font-medium text-gray-900 dark:text-white">${formatDate(contract.created_at)}</span>
        </div>
    </div>
`;

const equipments = contract.equipments;
if (equipments && equipments.length > 0) {
    let totalCount = 0;
    const rows = equipments.map(eq => {
        const count = Number(eq.count) || 0;
        totalCount += count;
        const label = equipmentLabels[eq.name] || eq.name;
        return `
        <div class="flex items-center justify-between py-3 border-b border-gray-100 dark:border-gray-600 last:border-0">
            <span class="text-sm text-gray-700 dark:text-gray-300">${esc(label)}</span>
            <span class="font-semibold text-gray-900 dark:text-white bg-gray-100 dark:bg-gray-700 px-3 py-1 rounded-full text-sm">${count}</span>
        </div>`;
    }).join('');

    document.getElementById('equipmentInfo').innerHTML = `
        <div class="mb-4 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
            <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-blue-700 dark:text-blue-300">Toplam Ekipman</span>
                <span class="text-lg font-bold text-blue-800 dark:text-blue-200">${totalCount}</span>
            </div>
        </div>
        <div>${rows}</div>
    `;
} else {
    document.getElementById('equipmentInfo').innerHTML = `
        <div class="text-center py-6">
            <span class="material-icons text-4xl text-gray-300 dark:text-gray-500" aria-hidden="true">inventory_2</span>
            <p class="text-gray-500 dark:text-gray-400 mt-2 text-sm">Ekipman bilgisi bulunmuyor</p>
        </div>
    `;
}
}
