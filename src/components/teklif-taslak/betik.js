/* eslint-disable */
// @ts-nocheck
/* Orijinal Teklif Taslakları liste betiği birebir; yalnızca localStorage token yönlendirmeleri çıkarıldı (bizde oturum çerezle). */

export function otListeKur() {
	const token = localStorage.getItem('token');

	
	try {
		const successMsg = sessionStorage.getItem('offer_templates_success');
		if (successMsg) {
			toastr.success(successMsg);
			sessionStorage.removeItem('offer_templates_success');
		}
	} catch (e) {
		
	}

	let currentPage = 0;
	let perPage = 25;
	let totalRecords = 0;
	let filteredRecords = 0;

	const filters = {
		search: ''
	};

	async function loadTemplates() {
		showLoading();

		try {
			const params = new URLSearchParams({
				start: currentPage * perPage,
				length: perPage,
				'search[value]': filters.search,
				draw: 1
			});

			
			const _ver = loadTemplates._v = (loadTemplates._v || 0) + 1;
			const response = await fetch(`/api/offer-templates?${params}`, {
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
			if (_ver !== loadTemplates._v) return;

			totalRecords = result.recordsTotal;
			filteredRecords = result.recordsFiltered;

			renderTemplates(result.data);
			updatePagination();
			hideLoading();
		} catch (error) {
			console.error('Error loading templates:', error);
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
								<span class="material-icons text-2xl" aria-hidden="true">description</span>
							</div>
						</div>
						<div class="flex-1 min-w-0">
							<h3 class="text-sm font-medium text-text-primary truncate">${esc(template.name)}</h3>
							<p class="text-xs text-text-muted mt-0.5">
								Oluşturulma: ${formatDate(template.created_at)}
							</p>
						</div>
					</div>

					<!-- Actions -->
					<div class="flex-shrink-0">
						<div class="relative inline-block text-left">
							<button type="button" class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors" onclick="toggleDropdown(${template.id})">
								<span class="material-icons text-gray-600 dark:text-gray-300" aria-hidden="true">more_vert</span>
							</button>
							<div id="dropdown-${template.id}" class="hidden absolute right-0 z-50 mt-1 w-44 origin-top-right rounded-md bg-surface-0 shadow-lg border border-surface-200">
								<div class="py-1">
									<button type="button" onclick="previewOfferTemplate(${template.id})" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors text-left">
										<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>
										<span>Önizle</span>
									</button>
									<a href="/admin/offer-templates/${template.id}/edit" class="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
										<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">edit</span>
										<span>Düzenle</span>
									</a>
																		<a href="/admin/offer-templates/${template.id}/save-as" class="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-green-50 dark:hover:bg-gray-700 transition-colors">
										<span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">content_copy</span>
										<span>Farklı Kaydet</span>
									</a>
																		<div class="border-t border-surface-200 my-0.5"></div>
									<button onclick="deleteTemplate(${template.id})" class="w-full flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left">
										<span class="material-icons text-base" aria-hidden="true">delete</span>
										<span>Sil</span>
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
		`).join('');

		container.classList.remove('hidden');
	}

	function formatDate(dateString) {
		const date = new Date(dateString);
		return date.toLocaleDateString('tr-TR', { 
			year: 'numeric', 
			month: 'long', 
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	window.toggleDropdown = function(id) {
		const dropdown = document.getElementById(`dropdown-${id}`);
		const isHidden = dropdown.classList.contains('hidden');
		
		document.querySelectorAll('[id^="dropdown-"]').forEach(d => d.classList.add('hidden'));
		
		if (isHidden) {
			dropdown.classList.remove('hidden');
		}
	};

	document.addEventListener('click', function(event) {
		if (!event.target.closest('[onclick^="toggleDropdown"]') && !event.target.closest('[id^="dropdown-"]')) {
			document.querySelectorAll('[id^="dropdown-"]').forEach(d => d.classList.add('hidden'));
		}
	});

	
	
	
	window.previewOfferTemplate = async function(id) {
		document.querySelectorAll('[id^="dropdown-"]').forEach(d => d.classList.add('hidden'));

		const token = localStorage.getItem('token');

		
		
		const win = window.open('', '_blank');
		if (!win) { toastr.error('Pop-up engelleyici aktif. Lütfen izin verin.'); return; }
		win.document.write('<p style="font:14px system-ui;padding:24px;color:#555">Önizleme hazırlanıyor…</p>');

		try {
			const res = await fetch(`/api/offer-templates/${id}/preview`, {
				headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + token }
			});
			const data = await res.json();

			if (res.ok && data.status === 'success' && data.html) {
				win.document.open();
				win.document.write(data.html);
				win.document.close();
			} else {
				win.close();
				toastr.error(data.message || 'Önizleme oluşturulamadı.');
			}
		} catch (e) {
			win.close();
			toastr.error('Önizleme hatası.');
		}
	};

	window.deleteTemplate = function(id) {
		confirmDelete({
			title: 'Taslağı Sil',
			message: 'Bu taslağı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.',
			confirmText: 'Sil',
			cancelText: 'İptal',
			onConfirm: async () => {
				try {
					const response = await fetch(`/api/offer-templates/${id}`, {
						method: 'DELETE',
						headers: {
							'Authorization': 'Bearer ' + token,
							'Accept': 'application/json'
						}
					});

					if (!response.ok) throw new Error('Delete failed');

					const result = await response.json();
					
					if (result.success) {
						toastr.success('Taslak başarıyla silindi');
						loadTemplates();
					}
				} catch (error) {
					console.error('Error deleting template:', error);
					toastr.error('Taslak silinirken bir hata oluştu');
				}
			}
		});
	};

	function updatePagination() {
		const totalPages = Math.ceil(filteredRecords / perPage);
		const start = filteredRecords > 0 ? (currentPage * perPage) + 1 : 0;
		const end = Math.min((currentPage + 1) * perPage, filteredRecords);

		document.getElementById('showing-text').textContent = 
			`${filteredRecords} kayıttan ${start} - ${end} arası gösteriliyor`;
		document.getElementById('showing-text-mobile').textContent = 
			`${filteredRecords} kayıttan ${start} - ${end} arası`;

		updatePaginationButtons(totalPages);
	}

	function updatePaginationButtons(totalPages) {
		const prevBtn = document.getElementById('prev-page');
		const nextBtn = document.getElementById('next-page');
		const pageNumbers = document.getElementById('page-numbers');

		prevBtn.disabled = currentPage === 0;
		nextBtn.disabled = currentPage >= totalPages - 1;

		let pages = '';
		const maxVisible = 5;
		let startPage = Math.max(0, currentPage - Math.floor(maxVisible / 2));
		let endPage = Math.min(totalPages - 1, startPage + maxVisible - 1);

		if (endPage - startPage < maxVisible - 1) {
			startPage = Math.max(0, endPage - maxVisible + 1);
		}

		for (let i = startPage; i <= endPage; i++) {
			pages += `
				<button onclick="goToPage(${i})" class="px-3 py-2 border ${i === currentPage ? 'bg-blue-600 text-white border-blue-600' : 'border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-100'} rounded-md transition-colors text-sm">
					${i + 1}
				</button>
			`;
		}
		pageNumbers.innerHTML = pages;

		const prevBtnMobile = document.getElementById('prev-page-mobile');
		const nextBtnMobile = document.getElementById('next-page-mobile');
		const pageNumbersMobile = document.getElementById('page-numbers-mobile');

		prevBtnMobile.disabled = currentPage === 0;
		nextBtnMobile.disabled = currentPage >= totalPages - 1;
		pageNumbersMobile.innerHTML = pages;
	}

	window.goToPage = function(page) {
		currentPage = page;
		loadTemplates();
	};

	document.getElementById('prev-page').addEventListener('click', () => {
		if (currentPage > 0) {
			currentPage--;
			loadTemplates();
		}
	});

	document.getElementById('next-page').addEventListener('click', () => {
		const totalPages = Math.ceil(filteredRecords / perPage);
		if (currentPage < totalPages - 1) {
			currentPage++;
			loadTemplates();
		}
	});

	document.getElementById('prev-page-mobile').addEventListener('click', () => {
		if (currentPage > 0) {
			currentPage--;
			loadTemplates();
		}
	});

	document.getElementById('next-page-mobile').addEventListener('click', () => {
		const totalPages = Math.ceil(filteredRecords / perPage);
		if (currentPage < totalPages - 1) {
			currentPage++;
			loadTemplates();
		}
	});

	document.getElementById('per-page').addEventListener('change', (e) => {
		perPage = parseInt(e.target.value);
		currentPage = 0;
		loadTemplates();
	});

	let searchTimeout;
	document.getElementById('search-input').addEventListener('input', (e) => {
		clearTimeout(searchTimeout);
		searchTimeout = setTimeout(() => {
			filters.search = e.target.value;
			currentPage = 0;
			loadTemplates();
		
		}, 300);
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
