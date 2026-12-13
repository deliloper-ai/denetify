/* eslint-disable */
// @ts-nocheck
/* Orijinal isg-katip/index sayfa betiği birebir (DOMContentLoaded gövdesi); yalnızca token denetimi çıkarıldı. */
export function isgListeKur() {
	const token = ''; // bizde oturum çerezle; orijinaldeki localStorage token denetimi gerekmiyor

	let currentPage = 0, perPage = 25, totalRecords = 0, filteredRecords = 0;
	let currentStatus = 'all';
	const filters = {
		contract_id: '',
		company_title: '',
		personnel_query: '',
		start_date_min: '',
		end_date_max: '',
		status_filter: '',
		equipment_state: '',
		company_approved: '',
		personnel_approved: ''
	};

	const STATUS_CONFIG = {
		devam_eden:                       { label: 'Devam Eden',              color: 'green',  icon: 'play_circle' },
		onay_bekleyen:                    { label: 'Onay Bekleyen',           color: 'blue',   icon: 'hourglass_top' },
		guncellenmesi_gereken:            { label: 'Güncellenmesi Gereken',   color: 'yellow', icon: 'update' },
		sure_guncellemesi_onay_bekleyen:  { label: 'Süre Güncelleme Onayı',  color: 'indigo', icon: 'schedule_send' },
		asgari_sureden_fazla:             { label: 'Asgari Süreden Fazla',   color: 'orange', icon: 'warning_amber' },
		gecmis:                           { label: 'Geçmiş',                 color: 'gray',   icon: 'history' },
		sonlandirilmis:                   { label: 'Sonlandırılmış',         color: 'red',    icon: 'stop_circle' },
		iptal_edilen:                     { label: 'İptal Edilen',           color: 'red',    icon: 'cancel' },
	};

	const COLOR_CLASSES = {
		green:  { bg: 'bg-green-100 dark:bg-green-900/30',  text: 'text-green-800 dark:text-green-300',  dot: 'bg-green-500' },
		blue:   { bg: 'bg-blue-100 dark:bg-blue-900/30',    text: 'text-blue-800 dark:text-blue-300',    dot: 'bg-blue-500' },
		yellow: { bg: 'bg-yellow-100 dark:bg-yellow-900/30',text: 'text-yellow-800 dark:text-yellow-300',dot: 'bg-yellow-500' },
		indigo: { bg: 'bg-indigo-100 dark:bg-indigo-900/30',text: 'text-indigo-800 dark:text-indigo-300',dot: 'bg-indigo-500' },
		orange: { bg: 'bg-orange-100 dark:bg-orange-900/30',text: 'text-orange-800 dark:text-orange-300',dot: 'bg-orange-500' },
		gray:   { bg: 'bg-surface-100',       text: 'text-gray-800 dark:text-gray-300',   dot: 'bg-gray-500' },
		red:    { bg: 'bg-red-100 dark:bg-red-900/30',      text: 'text-red-800 dark:text-red-300',      dot: 'bg-red-500' },
	};

	function statusBadge(status) {
		const cfg = STATUS_CONFIG[status];
		if (!cfg) return `<span class="px-2 py-0.5 text-xs rounded-full bg-surface-100 text-text-secondary">${esc(status)}</span>`;
		const clr = COLOR_CLASSES[cfg.color];
		return `<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${clr.bg} ${esc(clr.text)}">
			<span class="w-1.5 h-1.5 rounded-full ${clr.dot}"></span>${esc(cfg.label)}</span>`;
	}

	function esc(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
	function truncate(str, max) {
		if (!str) return '-';
		return str.length > max ? str.substring(0, max) + '...' : str;
	}

	function initTabs() {
		document.querySelectorAll('.status-tab').forEach(tab => {
			tab.addEventListener('click', function() {
				const status = this.dataset.status;
				setActiveTab(status);
				currentStatus = status;
				currentPage = 0;
				loadContracts();
			});
		});
		loadStatusCounts();
	}

	function setActiveTab(status) {
		let aktif = null;
		document.querySelectorAll('.status-tab').forEach(tab => {
			const secili = tab.dataset.status === status;
			tab.classList.toggle('is-active', secili);
			if (secili) aktif = tab;
		});
		
		if (aktif) aktif.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
	}

	async function loadStatusCounts() {
		try {
			const res = await fetch('/api/isg-katip/status-counts', {
				headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json', 'X-No-Loading': '1' }
			});
			if (!res.ok) return;
			const r = await res.json();
			if (!r.success) return;
			const counts = r.data;
			document.querySelectorAll('.status-tab').forEach(tab => {
				const status = tab.dataset.status;
				const countEl = tab.querySelector('.tab-count');
				if (!countEl) return;
				const count = status === 'all' ? (counts.all || 0) : (counts[status] || 0);
				countEl.textContent = count;
				if (status !== 'all' && count === 0) {
					tab.classList.add('opacity-50');
				} else {
					tab.classList.remove('opacity-50');
				}
			});
		} catch(e) { console.error('Status counts error:', e); }
	}

	async function loadContracts() {
		const _ver = loadContracts._v = (loadContracts._v || 0) + 1;
		if (loadContracts._ac) loadContracts._ac.abort();
		const ac = loadContracts._ac = new AbortController();
		showLoading();
		try {
			const params = new URLSearchParams({
				start: currentPage * perPage, length: perPage,
				draw: _ver
			});
			Object.entries(filters).forEach(([key, value]) => {
				if (value !== '') params.append(key, value);
			});
			if (currentStatus !== 'all') params.append('status', currentStatus);

			const res = await fetch(`/api/isg-katip?${params}`, {
				signal: ac.signal,
				headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json', 'X-No-Loading': '1' }
			});
			if (!res.ok) throw new Error('HTTP ' + res.status);
			const r = await res.json();
			if (_ver !== loadContracts._v) return;
			totalRecords = r.recordsTotal;
			filteredRecords = r.recordsFiltered;
			document.getElementById('error-state').classList.add('hidden');
			renderContracts(r.data);
			updatePagination();
			hideLoading();
		} catch(e) {
			if (e && e.name === 'AbortError') return;
			if (_ver !== loadContracts._v) return;
			hideLoading();
			showError();
		}
	}

	function formatDate(d) {
		if (!d) return '<span class="text-text-muted">-</span>';
		return new Date(d).toLocaleDateString('tr-TR');
	}

	function approvalBadge(approved, label) {
		return approved
			? `<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
				<span class="material-icons text-[12px]" aria-hidden="true">check_circle</span>${esc(label)}</span>`
			: `<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
				<span class="material-icons text-[12px]" aria-hidden="true">schedule</span>${esc(label)}</span>`;
	}

	function renderContracts(list) {
		const tbody = document.getElementById('contracts-table-body');
		const mobile = document.getElementById('contracts-mobile-cards');

		if (!list || !list.length) {
			tbody.innerHTML = `
				<tr>
					<td colspan="9" class="px-6 py-12 text-center text-sm text-gray-500 dark:text-gray-400">
						Sözleşme bulunamadı
					</td>
				</tr>`;
			mobile.innerHTML = `
				<div class="px-6 py-12 text-center text-sm text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-lg border border-dashed border-surface-200">
					Sözleşme bulunamadı
				</div>`;
			return;
		}

		tbody.innerHTML = list.map(c => {
			const eqCount = c.equipments ? c.equipments.reduce((s, e) => s + (e.count || 0), 0) : 0;
			return `
			<tr class="hover:bg-blue-50/40 dark:hover:bg-gray-700/40 transition-colors">
				<td class="px-4 lg:px-6 py-3"><span class="font-mono text-[12px] font-bold bg-surface-100/80 text-text-secondary px-2 py-1 rounded">${esc(c.contract_id)}</span></td>
				<td class="px-4 lg:px-6 py-3">
					<div class="font-medium text-text-primary max-w-[200px] truncate" title="${esc(c.company_title || '')}">${esc(truncate(c.company_title, 30))}</div>
					<div class="text-[11px] text-gray-500 dark:text-gray-400 font-mono">${esc(c.company_sgk_number || '')}</div>
				</td>
				<td class="px-4 lg:px-6 py-3">
					<div class="font-medium text-text-primary">${esc(c.personnel_name || '-')}</div>
					<div class="text-[11px] text-gray-500 dark:text-gray-400 font-mono">${esc(c.personnel_tc || '')}</div>
				</td>
				<td class="px-4 lg:px-6 py-3 whitespace-nowrap">
					<div class="text-text-primary text-[13px]">${formatDate(c.start_date)}</div>
					<div class="text-[11px] text-gray-500 dark:text-gray-400">${formatDate(c.end_date)}</div>
				</td>
				<td class="px-4 lg:px-6 py-3">${statusBadge(c.status)}</td>
				<td class="px-4 lg:px-6 py-3 hidden lg:table-cell">
					<span class="font-semibold text-text-primary">${eqCount}</span>
					<span class="text-gray-500 dark:text-gray-400 text-[11px]"> ekipman</span>
				</td>
				<td class="px-4 lg:px-6 py-3 text-center hidden xl:table-cell">${approvalBadge(c.company_approved, c.company_approved ? 'Onaylandı' : 'Bekliyor')}</td>
				<td class="px-4 lg:px-6 py-3 text-center hidden xl:table-cell">${approvalBadge(c.personnel_approved, c.personnel_approved ? 'Onaylandı' : 'Bekliyor')}</td>
				<td class="px-4 lg:px-6 py-3 text-right">
					<div class="relative inline-block text-left">
						<button type="button" class="w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 inline-flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors" onclick="toggleDD(event)" aria-label="İşlemler">
							<span class="material-icons text-[20px]" aria-hidden="true">more_vert</span>
						</button>
						<div id="dd-${c.id}" class="dropdown-menu hidden fixed z-[110] w-48 rounded-lg bg-white dark:bg-gray-800 shadow-xl border border-surface-200">
							<div class="py-1">
								<a href="/admin/isg-katip/${c.id}" class="flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"><span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>Detay</a>
																${c.status === 'devam_eden' ? `<a href="/admin/work-orders/create?isg_contract_id=${encodeURIComponent(c.contract_id)}" class="flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:bg-green-50 dark:hover:bg-gray-700 transition-colors"><span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">assignment_turned_in</span>İş Emri Aç</a>` : ''}
																								<a href="/admin/isg-katip/${c.id}/edit" class="flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors"><span class="material-icons text-base text-amber-600 dark:text-amber-400" aria-hidden="true">edit</span>Düzenle</a>
																								<div class="border-t border-surface-200 my-0.5"></div>
								<button onclick="deleteContract(${c.id})" class="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-left transition-colors"><span class="material-icons text-base" aria-hidden="true">delete</span>Sil</button>
															</div>
						</div>
					</div>
				</td>
			</tr>`;
		}).join('');

		mobile.innerHTML = list.map(c => {
			const eqCount = c.equipments ? c.equipments.reduce((s, e) => s + (e.count || 0), 0) : 0;
			return `
			<div class="bg-white dark:bg-gray-800 border border-surface-200 rounded-xl p-3.5 hover:border-blue-300 dark:hover:border-blue-700 transition-colors">
				<!-- Top row: ID + status + actions -->
				<div class="flex items-start justify-between gap-2 mb-2.5">
					<div class="flex items-center gap-2 flex-wrap min-w-0">
						<span class="font-mono text-[11px] font-bold bg-surface-100/80 text-text-secondary px-2 py-0.5 rounded">${esc(c.contract_id)}</span>
						${statusBadge(c.status)}
					</div>
					<div class="relative shrink-0">
						
						<button type="button" class="w-11 h-11 -mt-1 -mr-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 inline-flex items-center justify-center text-gray-500 dark:text-gray-400" onclick="toggleDD(event)" aria-label="İşlemler">
							<span class="material-icons text-[20px]" aria-hidden="true">more_vert</span>
						</button>
						<div id="dd-m-${c.id}" class="dropdown-menu hidden fixed z-[110] w-48 rounded-lg bg-white dark:bg-gray-800 shadow-xl border border-surface-200">
							<div class="py-1">
								<a href="/admin/isg-katip/${c.id}" class="flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:bg-blue-50 dark:hover:bg-gray-700"><span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>Detay</a>
																${c.status === 'devam_eden' ? `<a href="/admin/work-orders/create?isg_contract_id=${encodeURIComponent(c.contract_id)}" class="flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:bg-green-50 dark:hover:bg-gray-700"><span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">assignment_turned_in</span>İş Emri Aç</a>` : ''}
																								<a href="/admin/isg-katip/${c.id}/edit" class="flex items-center gap-2 px-3 py-2 text-sm text-text-secondary hover:bg-blue-50 dark:hover:bg-gray-700"><span class="material-icons text-base text-amber-600 dark:text-amber-400" aria-hidden="true">edit</span>Düzenle</a>
																								<div class="border-t border-surface-200 my-0.5"></div>
								<button onclick="deleteContract(${c.id})" class="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-left"><span class="material-icons text-base" aria-hidden="true">delete</span>Sil</button>
															</div>
						</div>
					</div>
				</div>

				<!-- Company -->
				<div class="mb-2">
					<div class="font-semibold text-text-primary text-[14px] leading-tight" title="${esc(c.company_title || '')}">${esc(c.company_title || '-')}</div>
					${c.company_sgk_number ? `<div class="text-[11px] text-gray-500 dark:text-gray-400 font-mono mt-0.5">${esc(c.company_sgk_number)}</div>` : ''}
				</div>

				<!-- Personnel -->
				<div class="flex items-center gap-2 text-[12.5px] text-text-secondary mb-1.5">
					<span class="material-icons text-[14px] text-text-muted" aria-hidden="true">person</span>
					<span class="font-medium">${esc(c.personnel_name || '-')}</span>
					${c.personnel_tc ? `<span class="text-[11px] text-gray-500 dark:text-gray-400 font-mono">${esc(c.personnel_tc)}</span>` : ''}
				</div>

				<!-- Dates -->
				<div class="flex items-center gap-2 text-[12.5px] text-text-secondary mb-2">
					<span class="material-icons text-[14px] text-text-muted" aria-hidden="true">event</span>
					<span>${formatDate(c.start_date)}</span>
					<span class="text-text-muted">→</span>
					<span>${formatDate(c.end_date)}</span>
				</div>

				<!-- Footer: equipment + approvals -->
				<div class="flex items-center flex-wrap gap-1.5 pt-2 border-t border-surface-200/60">
					<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full bg-surface-100 text-text-secondary">
						<span class="material-icons text-[12px]" aria-hidden="true">build</span>${eqCount} ekipman
					</span>
					${approvalBadge(c.company_approved, c.company_approved ? 'Firma ✓' : 'Firma ⏳')}
					${approvalBadge(c.personnel_approved, c.personnel_approved ? 'Personel ✓' : 'Personel ⏳')}
				</div>
			</div>`;
		}).join('');
	}

	
	window.toggleDD = function(e) {
		e.stopPropagation();
		const btn = e.currentTarget;
		const dd  = btn.parentElement.querySelector('.dropdown-menu');
		if (!dd) return;

		const acikti = !dd.classList.contains('hidden');
		document.querySelectorAll('.dropdown-menu').forEach(d => d.classList.add('hidden'));
		
		if (acikti) return;

		dd.classList.remove('hidden');
		
		window.duzlemMenuKonumla?.(btn, dd);
	};
	document.addEventListener('click', () => document.querySelectorAll('.dropdown-menu').forEach(d => d.classList.add('hidden')));
	window.addEventListener('scroll', () => document.querySelectorAll('.dropdown-menu').forEach(d => d.classList.add('hidden')), true);

	window.deleteContract = function(id) {
		confirmDelete({ title:'Sözleşmeyi Sil', message:'Bu sözleşmeyi silmek istediğinizden emin misiniz?', confirmText:'Sil', cancelText:'İptal',
			onConfirm: async () => {
				const r = await fetch(`/api/isg-katip/${id}`, { method:'DELETE', headers:{'Authorization':'Bearer '+token,'Accept':'application/json'} });
				if(r.ok) { toastr.success('Sözleşme silindi'); loadContracts(); loadStatusCounts(); } else { const h = await r.json().catch(() => ({})); toastr.error(h.message || 'Sözleşme silinirken bir hata oluştu.'); }
			}
		});
	};

	function updatePagination() {
		const tp = Math.ceil(filteredRecords/perPage), s = currentPage*perPage+1, e = Math.min((currentPage+1)*perPage, filteredRecords);
		const txt = filteredRecords > 0 ? `${filteredRecords} kayıttan ${s}-${e} arası` : '0 kayıt';
		document.getElementById('showing-text').textContent = txt;
		document.getElementById('showing-text-mobile').textContent = txt;
		['','-mobile'].forEach(sx => {
			document.getElementById('prev-page'+sx).disabled = currentPage===0;
			document.getElementById('next-page'+sx).disabled = currentPage>=tp-1;
			let p='', mx=5, st=Math.max(0,currentPage-2), en=Math.min(tp-1,st+mx-1);
			if(en-st<mx-1) st=Math.max(0,en-mx+1);
			for(let i=st;i<=en;i++) p+=`<button onclick="goToPage(${i})" class="px-3 py-2 border ${i===currentPage?'bg-blue-600 text-white border-blue-600':'border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-100'} rounded-md text-sm transition-colors">${i+1}</button>`;
			document.getElementById('page-numbers'+sx).innerHTML = p;
		});
	}

	window.goToPage = function(p) { currentPage=p; loadContracts(); };
	document.getElementById('prev-page').addEventListener('click', () => { if(currentPage>0){currentPage--;loadContracts();} });
	document.getElementById('next-page').addEventListener('click', () => { if(currentPage<Math.ceil(filteredRecords/perPage)-1){currentPage++;loadContracts();} });
	document.getElementById('prev-page-mobile').addEventListener('click', () => { if(currentPage>0){currentPage--;loadContracts();} });
	document.getElementById('next-page-mobile').addEventListener('click', () => { if(currentPage<Math.ceil(filteredRecords/perPage)-1){currentPage++;loadContracts();} });
	document.getElementById('per-page').addEventListener('change', e => { perPage=parseInt(e.target.value); currentPage=0; loadContracts(); });

	
	let st;
	document.querySelectorAll('.column-filter-input').forEach((input) => {
		input.addEventListener('input', (e) => {
			const key = e.target.dataset.filterKey;
			clearTimeout(st);
			st = setTimeout(() => {
				filters[key] = e.target.value.trim();
				
				document.querySelectorAll(`[data-filter-key="${key}"]`).forEach(el => {
					if (el !== e.target && el.value !== e.target.value) el.value = e.target.value;
				});
				currentPage = 0;
				loadContracts();
			}, 400);
		});
	});

	document.querySelectorAll('.column-filter-select').forEach((select) => {
		select.addEventListener('change', (e) => {
			const key = e.target.dataset.filterKey;
			filters[key] = e.target.value;
			document.querySelectorAll(`[data-filter-key="${key}"]`).forEach(el => {
				if (el !== e.target && el.value !== e.target.value) el.value = e.target.value;
			});
			currentPage = 0;
			loadContracts();
		});
	});

	document.getElementById('reset-filters').addEventListener('click', () => {
		document.querySelectorAll('.column-filter-input').forEach((input) => { input.value = ''; });
		document.querySelectorAll('.column-filter-select').forEach((select) => { select.value = ''; });
		Object.keys(filters).forEach((key) => { filters[key] = ''; });
		perPage = 25;
		document.getElementById('per-page').value = '25';
		currentPage = 0;
		loadContracts();
	});

	function showLoading() {
		document.getElementById('loading-state').classList.remove('hidden');
		document.getElementById('empty-state').classList.add('hidden');
		document.getElementById('error-state').classList.add('hidden');
	}
	function hideLoading() { document.getElementById('loading-state').classList.add('hidden'); }
	function showError() {
		document.getElementById('contracts-table-body').innerHTML = '';
		document.getElementById('contracts-mobile-cards').innerHTML = '';
		document.getElementById('error-state').classList.remove('hidden');
	}
	document.getElementById('error-retry').addEventListener('click', () => { loadContracts(); });

	initTabs();
	loadContracts();
}
