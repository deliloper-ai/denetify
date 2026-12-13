/* eslint-disable */
// @ts-nocheck
/* Orijinal Dokümantasyon sayfa betikleri birebir. Yalnızca localStorage token denetimi çıkarıldı (bizde oturum çerezle). */

export function dokListeKur() {
	const token = localStorage.getItem('token');
	const statusMessage = localStorage.getItem('status_message');
	const statusType = localStorage.getItem('status_type');
	
	if (statusMessage) {
		toastr[statusType || 'success'](statusMessage, statusType === 'success' ? 'Başarılı' : 'Bilgi');
		localStorage.removeItem('status_message');
		localStorage.removeItem('status_type');
	}

	let currentPage = 1;
	let perPage = 25;
	let searchQuery = '';
	let typeFilter = '';
	let statusFilter = '';
	let totalRecords = 0;
	let filteredRecords = 0;
	let allDocumentations = [];

	const loading = document.getElementById('loading');
	const emptyState = document.getElementById('empty-state');
	const documentationsContainer = document.getElementById('documentations-container');
	const pageNumbers = document.getElementById('page-numbers');
	const pageNumbersMobile = document.getElementById('page-numbers-mobile');
	const showingText = document.getElementById('showing-text');
	const showingTextMobile = document.getElementById('showing-text-mobile');
	const prevPage = document.getElementById('prev-page');
	const nextPage = document.getElementById('next-page');
	const prevPageMobile = document.getElementById('prev-page-mobile');
	const nextPageMobile = document.getElementById('next-page-mobile');

	async function loadDocumentations() {
		showLoading();

		try {
			const params = new URLSearchParams({
				page: currentPage,
				per_page: perPage,
				search: searchQuery,
				type: typeFilter,
				is_active: statusFilter
			});

			
			const _ver = loadDocumentations._v = (loadDocumentations._v || 0) + 1;
			const response = await fetch(`/api/documentations?${params}`, {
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
				throw new Error('Failed to load documentations');
			}

			const data = await response.json();
			if (_ver !== loadDocumentations._v) return;
			
			if (data.success) {
				allDocumentations = data.data || [];
				totalRecords = data.pagination?.total || 0;
				filteredRecords = data.pagination?.total || 0;

				renderDocumentations();
				renderPagination();
				updateShowingText();
				hideLoading();
			}
		} catch (error) {
			console.error('Error loading documentations:', error);
			toastr.error('Dokümantasyonlar yüklenirken bir hata oluştu.', 'Hata');
			hideLoading();
			showEmpty();
		}
	}

	function showLoading() {
		if (loading) loading.classList.remove('hidden');
		if (documentationsContainer) documentationsContainer.classList.add('hidden');
		if (emptyState) emptyState.classList.add('hidden');
	}

	function hideLoading() {
		if (loading) loading.classList.add('hidden');
	}

	function showEmpty() {
		if (emptyState) emptyState.classList.remove('hidden');
		if (documentationsContainer) documentationsContainer.classList.add('hidden');
	}

	function renderDocumentations() {
		if (allDocumentations.length === 0) {
			showEmpty();
			return;
		}

		const typeColors = {
			'Standart': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
			'Talimat': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
			'Prosedür': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
			'Diğer': 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200'
		};

		const escapeHtml = (v) => {
			if (v === null || v === undefined) return '';
			return String(v)
				.replace(/&/g, '&amp;')
				.replace(/</g, '&lt;')
				.replace(/>/g, '&gt;')
				.replace(/"/g, '&quot;')
				.replace(/'/g, '&#39;')
				.replace(/`/g, '&#96;');
		};

		documentationsContainer.innerHTML = allDocumentations.map(doc => {
			const docId = parseInt(doc.id, 10) || 0;
			const nameSafe = escapeHtml(doc.name);
			const descSafe = escapeHtml(doc.description);
			const typeSafe = escapeHtml(doc.type);
			const fileNameSafe = escapeHtml(doc.file_name || 'Dosya');
			const creatorSafe = escapeHtml(doc.creator ? doc.creator.name : '-');
			return `
			<div class="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
				<div class="flex items-start gap-3 md:gap-4">
					<!-- Icon -->
					<div class="flex-shrink-0">
						<div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-sm">
							<span class="material-icons text-xl" aria-hidden="true">description</span>
						</div>
					</div>

					<!-- Documentation Info -->
					<div class="flex-1 min-w-0">
						<h3 class="font-medium text-text-primary text-sm md:text-base">${nameSafe}</h3>
						${doc.description ? `<p class="text-xs md:text-sm text-text-muted mt-0.5 line-clamp-2">${descSafe}</p>` : ''}

						<!-- Meta Info (Mobile) -->
						<div class="flex flex-wrap items-center gap-2 mt-2">
							<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${typeColors[doc.type] || typeColors['Diğer']}">${typeSafe}</span>
							<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${doc.is_active ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}">
								${doc.is_active ? 'Aktif' : 'Pasif'}
							</span>
							${doc.file_name ? `<span class="inline-flex items-center text-xs text-text-muted"><span class="material-icons text-sm mr-0.5" aria-hidden="true">attach_file</span>${fileNameSafe}</span>` : ''}
							${doc.upload_status === 'pending' ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 dark:bg-yellow-900/60 text-yellow-800 dark:text-yellow-200"><span class="material-icons text-sm mr-0.5" aria-hidden="true">hourglass_top</span>Yükleniyor</span>` : ''}
							${doc.upload_status === 'failed' ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 dark:bg-red-900/60 text-red-800 dark:text-red-200"><span class="material-icons text-sm mr-0.5" aria-hidden="true">error</span>Yükleme başarısız</span>` : ''}
						</div>

						<!-- Creator & Date -->
						<div class="flex items-center gap-3 mt-2 text-xs text-text-muted">
							<span>${creatorSafe}</span>
							<span>•</span>
							<span>${new Date(doc.created_at).toLocaleDateString('tr-TR')}</span>
						</div>
					</div>

					<!-- Actions Dropdown -->
					<div class="relative inline-block text-left dropdown-container flex-shrink-0">
						<button type="button" aria-label="İşlemler" aria-haspopup="true" class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors dropdown-toggle focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600" data-doc-id="${docId}">
							<span class="material-icons text-gray-600 dark:text-gray-300" aria-hidden="true">more_vert</span>
						</button>
						<div class="dropdown-menu hidden absolute right-0 z-50 mt-1 w-44 origin-top-right rounded-md bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700">
							<div class="py-1">
								<a href="/admin/documentations/${docId}" class="flex items-center gap-2 w-full px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
									<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>
									<span>Görüntüle</span>
								</a>
								${doc.download_url ? `
									<a href="${escapeHtml(doc.download_url)}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2 w-full px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-green-50 dark:hover:bg-gray-700 transition-colors">
										<span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">download</span>
										<span>İndir</span>
									</a>
								` : ''}
																<a href="/admin/documentations/${docId}/edit" class="flex items-center gap-2 w-full px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-indigo-50 dark:hover:bg-gray-700 transition-colors">
									<span class="material-icons text-base text-indigo-600 dark:text-indigo-400" aria-hidden="true">edit</span>
									<span>Düzenle</span>
								</a>
																								<div class="border-t border-surface-200 my-0.5"></div>
								<button type="button" class="flex items-center gap-2 w-full px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left delete-doc" data-id="${docId}">
									<span class="material-icons text-base" aria-hidden="true">delete</span>
									<span>Sil</span>
								</button>
															</div>
						</div>
					</div>
				</div>
			</div>
		`;
		}).join('');

		documentationsContainer.classList.remove('hidden');
		emptyState.classList.add('hidden');
	}

	function renderPagination() {
		const totalPages = Math.ceil(filteredRecords / perPage);

		if (prevPage) prevPage.disabled = currentPage === 1;
		if (nextPage) nextPage.disabled = currentPage === totalPages || totalPages === 0;

		if (prevPageMobile) prevPageMobile.disabled = currentPage === 1;
		if (nextPageMobile) nextPageMobile.disabled = currentPage === totalPages || totalPages === 0;

		let pages = [];
		if (totalPages <= 7) {
			pages = Array.from({length: totalPages}, (_, i) => i + 1);
		} else {
			if (currentPage <= 3) {
				pages = [1, 2, 3, 4, '...', totalPages];
			} else if (currentPage >= totalPages - 2) {
				pages = [1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
			} else {
				pages = [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
			}
		}

		if (pageNumbers) {
			pageNumbers.innerHTML = pages.map(page => {
				if (page === '...') {
					return '<span class="px-3 py-1.5 text-sm text-gray-500 dark:text-gray-400">...</span>';
				}
				return `<button class="px-3 py-1.5 text-sm border border-surface-200 rounded-md ${page === currentPage ? 'bg-blue-600 text-white border-blue-600' : 'bg-surface-0 text-text-secondary hover:bg-surface-100'} transition-colors page-btn" data-page="${page}">${page}</button>`;
			}).join('');
		}

		let mobilePages = [];
		if (totalPages <= 5) {
			mobilePages = Array.from({length: totalPages}, (_, i) => i + 1);
		} else {
			if (currentPage === 1) {
				mobilePages = [1, 2, '...', totalPages];
			} else if (currentPage === totalPages) {
				mobilePages = [1, '...', totalPages - 1, totalPages];
			} else {
				mobilePages = [1, '...', currentPage, '...', totalPages];
			}
		}

		if (pageNumbersMobile) {
			pageNumbersMobile.innerHTML = mobilePages.map(page => {
				if (page === '...') {
					return '<span class="px-2 py-1 text-sm text-gray-500 dark:text-gray-400">...</span>';
				}
				return `<button class="w-10 h-10 text-sm border border-surface-200 rounded-md ${page === currentPage ? 'bg-blue-600 text-white border-blue-600' : 'bg-surface-0 text-text-secondary'} transition-colors page-btn-mobile" data-page="${page}">${page}</button>`;
			}).join('');
		}
	}

	function updateShowingText() {
		const start = (currentPage - 1) * perPage + 1;
		const end = Math.min(currentPage * perPage, filteredRecords);
		if (showingText) {
			showingText.textContent = `${filteredRecords} kayıttan ${start} - ${end} arası gösteriliyor`;
		}
		if (showingTextMobile) {
			showingTextMobile.textContent = `${filteredRecords} kayıttan ${start} - ${end} arası`;
		}
	}

	if (prevPage) {
		prevPage.addEventListener('click', function() {
			if (currentPage > 1) {
				currentPage--;
				loadDocumentations();
			}
		});
	}

	if (nextPage) {
		nextPage.addEventListener('click', function() {
			const totalPages = Math.ceil(filteredRecords / perPage);
			if (currentPage < totalPages) {
				currentPage++;
				loadDocumentations();
			}
		});
	}

	if (pageNumbers) {
		pageNumbers.addEventListener('click', function(e) {
			if (e.target.classList.contains('page-btn')) {
				currentPage = parseInt(e.target.dataset.page);
				loadDocumentations();
			}
		});
	}

	if (prevPageMobile) {
		prevPageMobile.addEventListener('click', function() {
			if (currentPage > 1) {
				currentPage--;
				loadDocumentations();
			}
		});
	}

	if (nextPageMobile) {
		nextPageMobile.addEventListener('click', function() {
			const totalPages = Math.ceil(filteredRecords / perPage);
			if (currentPage < totalPages) {
				currentPage++;
				loadDocumentations();
			}
		});
	}

	if (pageNumbersMobile) {
		pageNumbersMobile.addEventListener('click', function(e) {
			if (e.target.classList.contains('page-btn-mobile')) {
				currentPage = parseInt(e.target.dataset.page);
				loadDocumentations();
			}
		});
	}

	if (documentationsContainer) {
		documentationsContainer.addEventListener('click', function(e) {
			const toggleBtn = e.target.closest('.dropdown-toggle');

			if (toggleBtn) {
				e.stopPropagation();
				const dropdownContainer = toggleBtn.closest('.dropdown-container');
				const dropdown = toggleBtn.nextElementSibling;
				const allDropdowns = document.querySelectorAll('.dropdown-menu');
				const allContainers = document.querySelectorAll('.dropdown-container');

				allDropdowns.forEach(d => {
					if (d !== dropdown) {
						d.classList.add('hidden');
					}
				});
				
				allContainers.forEach(c => {
					c.style.zIndex = '';
				});
				
				const isHidden = dropdown.classList.contains('hidden');
				dropdown.classList.toggle('hidden');
				
				if (isHidden) {
					dropdownContainer.style.zIndex = '9999';
				}
				
				return;
			}

			const deleteBtn = e.target.closest('.delete-doc');

			if (deleteBtn) {
				const docId = deleteBtn.dataset.id;
				deleteDocumentation(docId);
			}
		});
	}

	document.addEventListener('click', function(e) {
		if (!e.target.closest('.dropdown-container')) {
			document.querySelectorAll('.dropdown-menu').forEach(dropdown => {
				dropdown.classList.add('hidden');
			});
			document.querySelectorAll('.dropdown-container').forEach(container => {
				container.style.zIndex = '';
			});
		}
	});
	window.addEventListener('scroll', function() {
		document.querySelectorAll('.dropdown-menu').forEach(dropdown => {
			dropdown.classList.add('hidden');
		});
		document.querySelectorAll('.dropdown-container').forEach(container => {
			container.style.zIndex = '';
		});
	}, true);



	async function deleteDocumentation(id) {
		if (!(await confirmAsync({ title: 'Onaylıyor musunuz?', message: 'Bu dokümantasyonu silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.', type: 'danger' }))) {
			return;
		}

		try {
			const response = await fetch(`/api/documentations/${id}`, {
				method: 'DELETE',
				headers: {
					'Authorization': 'Bearer ' + token,
					'Accept': 'application/json'
				}
			});

			const data = await response.json();

			if (response.ok && data.success) {
				toastr.success('Dokümantasyon başarıyla silindi.', 'Başarılı');
				loadDocumentations();
			} else {
				toastr.error(data.message || 'Dokümantasyon silinirken bir hata oluştu.', 'Hata');
			}
		} catch (error) {
			console.error('Error deleting documentation:', error);
			toastr.error('Dokümantasyon silinirken bir hata oluştu.', 'Hata');
		}
	}

	document.getElementById('search').addEventListener('input', debounce(function() {
		searchQuery = this.value;
		currentPage = 1;
		loadDocumentations();
	}, 300));

	document.getElementById('type-filter').addEventListener('change', function() {
		typeFilter = this.value;
		currentPage = 1;
		loadDocumentations();
	});

	document.getElementById('status-filter').addEventListener('change', function() {
		statusFilter = this.value;
		currentPage = 1;
		loadDocumentations();
	});

	document.getElementById('per-page').addEventListener('change', function() {
		perPage = parseInt(this.value);
		currentPage = 1;
		loadDocumentations();
	});

	function debounce(func, wait) {
		let timeout;
		return function executedFunction(...args) {
			const later = () => {
				clearTimeout(timeout);
				func.apply(this, args);
			};
			clearTimeout(timeout);
			timeout = setTimeout(later, wait);
		};
	}

	loadDocumentations();
}

export function dokOlusturKur() {
	const token = localStorage.getItem('token');

	const form = document.getElementById('documentation-form');
	const fileInput = document.getElementById('file');
	const fileInfo = document.getElementById('file-info');
	const fileName = document.getElementById('file-name');
	const removeFileBtn = document.getElementById('remove-file');
	let selectedFile = null;

	fileInput.addEventListener('change', function(e) {
		const file = e.target.files[0];
		if (file) {
			if (file.size > 10 * 1024 * 1024) {
				toastr.warning('Dosya boyutu 10MB\'dan küçük olmalıdır.', 'Uyarı');
				this.value = '';
				return;
			}
			selectedFile = file;
			fileName.textContent = file.name;
			fileInfo.classList.remove('hidden');
		}
	});

	removeFileBtn.addEventListener('click', function() {
		fileInput.value = '';
		selectedFile = null;
		fileInfo.classList.add('hidden');
	});

	function clearErrors() {
		document.querySelectorAll('.error-message').forEach(el => {
			el.classList.add('hidden');
			el.textContent = '';
		});
		document.querySelectorAll('input, select, textarea').forEach(el => {
			el.classList.remove('border-red-500');
		});
	}

	function showError(fieldId, message) {
		const field = document.getElementById(fieldId);
		const errorEl = document.getElementById(fieldId + '-error');
		
		if (field) {
			field.classList.add('border-red-500');
		}
		
		if (errorEl) {
			errorEl.textContent = message;
			errorEl.classList.remove('hidden');
		}
	}

	form.addEventListener('submit', async function(e) {
		e.preventDefault();
		clearErrors();

		const submitBtn = form.querySelector('button[type="submit"]');
		const originalBtnText = submitBtn.innerHTML;
		submitBtn.disabled = true;
		submitBtn.innerHTML = '<span class="material-icons text-base mr-2 animate-spin" aria-hidden="true">refresh</span>Kaydediliyor...';

		const formData = new FormData();
		formData.append('name', document.getElementById('name').value.trim());
		formData.append('type', document.getElementById('type').value);
		formData.append('description', document.getElementById('description').value.trim());
		formData.append('is_active', document.getElementById('is_active').checked ? 1 : 0);

		if (selectedFile) {
			formData.append('file', selectedFile);
		}

		try {
			const response = await fetch('/api/documentations', {
				method: 'POST',
				headers: {
					'Authorization': 'Bearer ' + token,
					'Accept': 'application/json'
				},
				body: formData
			});

			const data = await response.json();

			if (response.ok && data.success) {
				document.getElementById('documentation-form')?.dispatchEvent(new CustomEvent('autosave:clear'));
				localStorage.setItem('status_message', 'Dokümantasyon başarıyla oluşturuldu!');
				localStorage.setItem('status_type', 'success');
				window.location.href = '/admin/documentations';
			} else {
				if (data.errors) {
					
					Object.keys((!window.duzlemFormHata || window.duzlemFormHata.otomatik === false) ? data.errors : {}).forEach(key => {
						const errorMessage = Array.isArray(data.errors[key]) 
							? data.errors[key][0] 
							: data.errors[key];
						showError(key, errorMessage);
					});
					toastr.error('Lütfen form hatalarını düzeltin.', 'Doğrulama Hatası');
				} else {
					toastr.error(data.message || 'Dokümantasyon oluşturulurken bir hata oluştu.', 'Hata');
				}
				
				submitBtn.disabled = false;
				submitBtn.innerHTML = originalBtnText;
			}
		} catch (error) {
			console.error('Error creating documentation:', error);
			toastr.error('Dokümantasyon oluşturulurken bir hata oluştu.', 'Hata');
			submitBtn.disabled = false;
			submitBtn.innerHTML = originalBtnText;
		}
	});
}
