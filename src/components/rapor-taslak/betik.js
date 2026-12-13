/* eslint-disable */
// @ts-nocheck
/* Orijinal Rapor Taslakları liste betikleri birebir. Değişenler: localStorage token yönlendirmesi çıkarıldı; Önizle bizim yazdırma önizlemesini açar. */

(function () {
    if (typeof window === 'undefined') return; // sunucu tarafı işlemede çalışmaz
    if (window.rtOnizlemePdfAc) return;

    const BEKLEME =
        '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8">'
        + '<title>Önizleme hazırlanıyor…</title><style>'
        + 'body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;'
        + 'font-family:system-ui,-apple-system,sans-serif;color:#475569;background:#f8fafc}'
        + '.k{text-align:center}.h{width:34px;height:34px;margin:0 auto 14px;border:3px solid #cbd5e1;'
        + 'border-top-color:#2563eb;border-radius:50%;animation:d .8s linear infinite}'
        + '@keyframes d{to{transform:rotate(360deg)}}</style></head>'
        + '<body><div class="k"><div class="h"></div>'
        + '<div>Çıktı önizlemesi hazırlanıyor…</div></div></body></html>';

    
    window.rtOnizlemePdfAc = function (payload, token) {
        const sekme = window.open('', '_blank');
        if (sekme) {
            sekme.document.write(BEKLEME);
            sekme.document.close();
        }

        return fetch('/api/report-templates/preview-pdf', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify(payload)
        })
        .then(r => r.json().then(j => ({ ok: r.ok, body: j })))
        .then(({ ok, body }) => {
            if (ok && body.status === 'success' && body.url) {
                if (sekme) {
                    sekme.location.href = body.url;
                } else {
                    window.toastr?.error?.('Pop-up engelleyici aktif olabilir. Lütfen izin verin.');
                }
                return;
            }
            if (sekme) sekme.close();
            window.toastr?.error?.(body.message || 'Önizleme oluşturulamadı.');
        })
        .catch(err => {
            if (sekme) sekme.close();
            console.error('Önizleme hatası:', err);
            window.toastr?.error?.('Sunucu bağlantısında bir hata oluştu.');
        });
    };
})();

export function rtListeKur() {
		const token = localStorage.getItem('token');

	
	try {
		const successMsg = sessionStorage.getItem('report_template_success') || sessionStorage.getItem('report_templates_success');
		if (successMsg) {
			toastr.success(successMsg);
			sessionStorage.removeItem('report_template_success');
			sessionStorage.removeItem('report_templates_success');
		}
	} catch (e) {}
	
	if (window.rtOrtak) window.rtOrtak.kayitliUyarilariGoster();

	
	let currentPage = 1;
	let perPage = 25;
	let totalRecords = 0;
	let filteredRecords = 0;
	let searchQuery = '';
	let statusFilter = '';

	
	async function loadTemplates() {
		showLoading();

		try {
			const params = new URLSearchParams({
				start: (currentPage - 1) * perPage,
				length: perPage,
				'search[value]': searchQuery,
				is_active: statusFilter,
				draw: 1
			});

			const response = await fetch(`/api/report-templates?${params}`, {
				headers: {
					'Authorization': 'Bearer ' + token,
					'Accept': 'application/json'
				}
			});

			if (!response.ok) {
				if (response.status === 401) {
					localStorage.removeItem('token');
					window.location.href = '/auth/login';
					return;
				}
				throw new Error('API error');
			}

			const result = await response.json();
			
			totalRecords = result.recordsTotal;
			filteredRecords = result.recordsFiltered;

			renderTemplates(result.data);
			updatePagination();
			hideLoading();
		} catch (error) {
			toastr.error('Taslaklar yüklenirken bir hata oluştu');
			hideLoading();
			showEmptyState();
		}
	}

	
	function renderTemplates(templates) {
		const container = document.getElementById('templates-container');
		
		
		container.innerHTML = '';
		
		if (templates.length === 0) {
			showEmptyState();
			return;
		}

		hideEmptyState();

		container.innerHTML = templates.map(template => `
			<div class="px-4 md:px-6 py-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
			<div class="flex items-center justify-between gap-4">
			<!-- Template Info -->
			<div class="flex items-center gap-4 flex-1 min-w-0">
			<div class="flex-shrink-0">
			<div class="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center">
			<span class="material-icons text-2xl" aria-hidden="true">${template.is_default ? 'star' : 'article'}</span>
			</div>
			</div>
			<div class="flex-1 min-w-0">
			<div class="flex items-center gap-2">
			<h3 class="text-sm font-medium text-gray-900 dark:text-white truncate">${esc(template.name)}</h3>
			${template.is_default ? '<span class="px-1.5 py-0.5 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300 text-[10px] rounded font-bold uppercase">Varsayılan</span>' : ''}
			</div>
			<p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
			<span>${esc(template.inspection_type || 'Genel')} • ${template.created_at}</span>
			<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${template.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-gray-700/50 dark:text-gray-400'}">
			${template.is_active ? 'Aktif' : 'Pasif'}
			</span>
			</p>
			</div>
			</div>

			<!-- Actions -->
			<div class="flex-shrink-0 relative">
			<button type="button" aria-label="İşlemler" aria-haspopup="true" class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors dropdown-toggle focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600" data-id="${template.id}">
			<span class="material-icons text-gray-600 dark:text-gray-300" aria-hidden="true">more_vert</span>
			</button>
			<div id="dropdown-${template.id}" class="hidden dropdown-menu absolute right-0 z-50 mt-1 w-48 origin-top-right rounded-md bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700">
			<div class="py-1">
			<button onclick="previewTemplate(${template.id})" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors text-left">
			<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>
			<span>Önizle</span>
			</button>
			<a href="/admin/report-templates/${template.id}/edit" class="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
			<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">edit</span>
			<span>Düzenle</span>
			</a>
			<button onclick="duplicateTemplate(${template.id})" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-green-50 dark:hover:bg-gray-700 transition-colors text-left">
			<span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">content_copy</span>
			<span>Farklı Kaydet</span>
			</button>
			<button onclick="window.toggleStatus(${template.id})" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm ${template.is_active ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'} hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors text-left">
			<span class="material-icons text-base" aria-hidden="true">${template.is_active ? 'block' : 'check_circle'}</span>
			<span>${template.is_active ? 'Pasif Yap' : 'Aktif Yap'}</span>
			</button>
			${template.has_excel_template ? `
				<button onclick="window.downloadExcel(${template.id})" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors text-left">
				<span class="material-icons text-base" aria-hidden="true">download</span>
				<span>Excel İndir</span>
				</button>
				` : ''}
				<div class="border-t border-gray-200 dark:border-gray-700 my-0.5"></div>
				<button onclick="window.deleteTemplate(${template.id})" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left">
				<span class="material-icons text-base" aria-hidden="true">delete</span>
				<span>Sil</span>
				</button>
				</div>
				</div>
				</div>
				</div>
				</div>
				`).join('');
}

    
    // Bizde: orijinal /api/report-templates/preview-pdf (taslak içeriğinden PDF) yerine taslağın yazdırma önizlemesi açılır.
    window.previewTemplate = function(id) {
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
        window.open(`/print/report-templates/${id}`, '_blank');
    };
    window.toggleStatus = async function(id) {
        
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
        
        try {
        	const res = await fetch(`/api/report-templates/${id}/toggle-status`, {
        		method: 'PATCH',
        		headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
        	});
        	const data = await res.json();
        	if (data.status === 'success') {
        		toastr.success('Durum güncellendi');
        		loadTemplates();
        	}
        } catch(e) { toastr.error('Hata oluştu'); }
    }

    
    window.duplicateTemplate = function(id) {
        
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
        window.location.href = `/admin/report-templates/${id}/save-as`;
    }

	
	window.deleteTemplate = function(id) {
        
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
        confirmDelete({
        	title: 'Taslağı Sil',
        	message: 'Bu taslak listeden kaldırılır. Bu taslakla oluşturulmuş rapor varsa taslağın dosyaları (Excel, kapak, ikon, görseller) korunur; hiç raporu yoksa bu dosyalar da silinir.',
        	onConfirm: async () => {
        		try {
        			const response = await fetch(`/api/report-templates/${id}`, {
        				method: 'DELETE',
        				headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
        			});
        			if (!response.ok) throw new Error('Delete failed');
        			const result = await response.json();
        			if (result.status === 'success') {
        				toastr.success('Taslak silindi');
        				loadTemplates();
        			}
        		} catch (error) {
        			toastr.error('Hata oluştu');
        		}
        	}
        });
    };

    window.downloadExcel = function(id) {
        
        document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
        window.open(`/api/report-templates/${id}/download-excel`, '_blank');
    }

	
	function updatePagination() {
		const totalPages = Math.ceil(filteredRecords / perPage);
		const start = filteredRecords > 0 ? ((currentPage - 1) * perPage) + 1 : 0;
		const end = Math.min(currentPage * perPage, filteredRecords);

		document.getElementById('showing-text').textContent = 
		`${filteredRecords} kayıttan ${start} - ${end} arası gösteriliyor`;

		renderPaginationButtons(totalPages);
	}

	function renderPaginationButtons(totalPages) {
		const pager = document.getElementById('pagination-buttons');
		let html = `
		<button type="button" aria-label="Önceki sayfa" onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''} class="p-2 border border-gray-300 dark:border-gray-600 rounded-md disabled:opacity-50 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
		<span class="material-icons text-sm" aria-hidden="true">chevron_left</span>
		</button>
		`;

		for(let i = 1; i <= totalPages; i++) {
			if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
				html += `
				<button onclick="goToPage(${i})" class="w-10 h-10 border ${i === currentPage ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600'} rounded-md text-sm font-bold transition-all">
				${i}
				</button>
				`;
			} else if (i === currentPage - 3 || i === currentPage + 3) {
				html += `<span class="px-2 text-gray-400">...</span>`;
			}
		}

		html += `
		<button type="button" aria-label="Sonraki sayfa" onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages || totalPages === 0 ? 'disabled' : ''} class="p-2 border border-gray-300 dark:border-gray-600 rounded-md disabled:opacity-50 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
		<span class="material-icons text-sm" aria-hidden="true">chevron_right</span>
		</button>
		`;
		pager.innerHTML = html;
	}

	window.goToPage = function(page) {
		currentPage = page;
		loadTemplates();
	};

	
	document.getElementById('per-page').onchange = (e) => {
		perPage = parseInt(e.target.value);
		currentPage = 1;
		loadTemplates();
	};

	document.getElementById('filter-status').onchange = (e) => {
		statusFilter = e.target.value;
		currentPage = 1;
		loadTemplates();
	};

	let searchTimeout;
	document.getElementById('search-input').oninput = (e) => {
		clearTimeout(searchTimeout);
		searchTimeout = setTimeout(() => {
			searchQuery = e.target.value;
			currentPage = 1;
			loadTemplates();
		}, 300);
	};

    
    document.addEventListener('click', e => {
    	const toggle = e.target.closest('.dropdown-toggle');
    	if(toggle) {
    		const id = toggle.dataset.id;
    		const menu = document.getElementById(`dropdown-${id}`);
    		document.querySelectorAll('.dropdown-menu').forEach(m => { if(m !== menu) m.classList.add('hidden'); });
    		menu.classList.toggle('hidden');
    	} else if(!e.target.closest('[id^="dropdown-"]')) {
    		document.querySelectorAll('.dropdown-menu').forEach(m => m.classList.add('hidden'));
    	}
    });

	
	function showLoading() {
		document.getElementById('loading-state').classList.remove('hidden');
		document.getElementById('templates-container').classList.add('hidden');
		document.getElementById('empty-state').classList.add('hidden');
	}

	function hideLoading() {
		document.getElementById('loading-state').classList.add('hidden');
		document.getElementById('templates-container').classList.remove('hidden');
	}

	function showEmptyState() {
		document.getElementById('empty-state').classList.remove('hidden');
		document.getElementById('templates-container').classList.add('hidden');
	}

	function hideEmptyState() {
		document.getElementById('empty-state').classList.add('hidden');
	}

	loadTemplates();
}
