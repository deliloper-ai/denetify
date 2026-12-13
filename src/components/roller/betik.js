/* eslint-disable */
// @ts-nocheck
/* Orijinal Yetki İşlemleri sayfa betikleri birebir. Değişenler: localStorage token yönlendirmesi çıkarıldı,
   Blade'in gömdüğü roleData / roleId / allPermissions parametre olarak gelir, liste satır menüsündeki Alpine
   (x-data/x-show/@click.away) için küçük bir eşdeğer (alpineMenu) eklendi. */

/** Alpine x-data="{ open: false }" menüsü: düğme aç/kapa, dışarı tıklayınca kapan, x-transition (150ms giriş / 75ms çıkış). */
function alpineMenu(kok) {
  kok.querySelectorAll('[x-data]').forEach((k) => {
    const dugme = k.querySelector(':scope > button');
    const menu = k.querySelector(':scope > [x-show]');
    if (!dugme || !menu) return;
    menu.style.display = 'none';
    let acik = false;
    const ayarla = (v) => {
      if (v === acik) return;
      acik = v;
      if (v) {
        menu.style.display = '';
        menu.animate([{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 150, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
      } else {
        menu.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.95)' }], { duration: 75, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }).onfinish = () => { if (!acik) menu.style.display = 'none'; };
      }
    };
    dugme.addEventListener('click', () => ayarla(!acik));
    document.addEventListener('click', (e) => { if (acik && !menu.contains(e.target) && !dugme.contains(e.target)) ayarla(false); });
  });
}

export function rolListeKur() {
		const token = localStorage.getItem('token');

		
		try {
			const successMsg = sessionStorage.getItem('roles_success');
			if (successMsg) {
				toastr.success(successMsg);
				sessionStorage.removeItem('roles_success');
			}
		} catch (e) {
			
		}

		let currentPage = 1;
		let perPage = 25;
		let searchQuery = '';
		let statusFilter = '';
		let totalRecords = 0;
		let filteredRecords = 0;

		
		try {
			const raw = sessionStorage.getItem('roles_list_state');
			if (raw) {
				const saved = JSON.parse(raw);
				if (typeof saved.currentPage === 'number') currentPage = saved.currentPage;
				if (typeof saved.perPage === 'number') perPage = saved.perPage;
				if (typeof saved.searchQuery === 'string') searchQuery = saved.searchQuery;
				if (typeof saved.statusFilter === 'string') statusFilter = saved.statusFilter;
			}
		} catch (e) {
		}

		const rolesContainer = document.getElementById('roles-container');
		const loadingState = document.getElementById('loading-state');
		const emptyState = document.getElementById('empty-state');
		const searchInput = document.getElementById('search');
		const statusFilterSelect = document.getElementById('status-filter');
		const prevButton = document.getElementById('prev-page');
		const nextButton = document.getElementById('next-page');
		const pageNumbers = document.getElementById('page-numbers');
		const showingText = document.getElementById('showing-text');
		const resetButton = document.getElementById('reset-filters');

		searchInput.value = searchQuery;
		statusFilterSelect.value = statusFilter;

		function persistListState() {
			try {
				sessionStorage.setItem('roles_list_state', JSON.stringify({
					currentPage,
					perPage,
					searchQuery,
					statusFilter
				}));
			} catch (e) {
			}
		}

		async function loadRoles() {
			showLoading();

			try {
				const params = new URLSearchParams({
					start: (currentPage - 1) * perPage,
					length: perPage,
					'search[value]': searchQuery
				});

				if (statusFilter !== '') {
					params.append('is_active', statusFilter);
				}

				
				const _ver = loadRoles._v = (loadRoles._v || 0) + 1;
				const response = await fetch(`/api/roles?${params}`, {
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
					throw new Error('Failed to load roles');
				}

				const data = await response.json();
				if (_ver !== loadRoles._v) return;

				if (data.status === 'success' && data.data) {
					totalRecords = data.data.recordsTotal;
					filteredRecords = data.data.recordsFiltered;
					renderRoles(data.data.data);
					updatePagination();
					persistListState();
				}
			} catch (error) {
				console.error('Error loading roles:', error);
				toastr.error('Roller yüklenirken bir hata oluştu.');
				hideLoading();
			}
		}

		function renderRoles(roles) {
			hideLoading();

			if (roles.length === 0) {
				rolesContainer.innerHTML = '';
				emptyState.classList.remove('hidden');
				return;
			}

			emptyState.classList.add('hidden');

			rolesContainer.innerHTML = roles.map(role => `
				<div class="p-6 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
				<div class="flex items-center justify-between gap-4">
				<div class="flex-1 min-w-0">
				<div class="flex items-center gap-3 mb-2">
				<span class="material-icons text-blue-600 dark:text-blue-400 text-2xl" aria-hidden="true">badge</span>
				<div class="flex-1 min-w-0">
				<h3 class="text-lg font-semibold text-text-primary truncate">${esc(role.name)}</h3>
				<code class="text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">${esc(role.slug)}</code>
				</div>
				</div>
				<p class="text-sm text-text-secondary mt-2 line-clamp-2">${esc(role.description || 'Açıklama yok')}</p>
				<div class="flex flex-wrap gap-2 mt-3">
				<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
				<span class="material-icons text-xs mr-1" aria-hidden="true">vpn_key</span>
				${role.permissions_count || 0} İzin
				</span>
				<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
				<span class="material-icons text-xs mr-1" aria-hidden="true">people</span>
				${role.users_count || 0} Kullanıcı
				</span>
				${role.is_active 
					? '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Aktif</span>'
					: '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">Pasif</span>'
				}
				</div>
				</div>
				<div class="relative" x-data="{ open: false }">
				<button aria-label="İşlemler" type="button" @click="open = !open" class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors">
				<span class="material-icons text-gray-600 dark:text-gray-300" aria-hidden="true">more_vert</span>
				</button>
				<div x-show="open" @click.away="open = false" x-transition class="absolute right-0 z-[100] mt-1 w-44 origin-top-right rounded-md bg-white dark:bg-gray-800 shadow-lg border border-surface-200">
				<div class="py-1">
				<a href="/admin/roles/${role.id}" class="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
				<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>
				<span>Görüntüle</span>
				</a>
								<a href="/admin/roles/${role.id}/edit" class="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
				<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">edit</span>
				<span>Düzenle</span>
				</a>
												<a href="/admin/roles/${role.id}/save-as" class="flex items-center gap-2 px-3 py-1.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-green-50 dark:hover:bg-gray-700 transition-colors">
				<span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">content_copy</span>
				<span>Farklı Kaydet</span>
				</a>
												<div class="border-t border-surface-200 my-0.5"></div>
				<button type="button" class="delete-role w-full flex items-center gap-2 px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-gray-700 transition-colors text-left" data-id="${role.id}">
				<span class="material-icons text-base" aria-hidden="true">delete</span>
				<span>Sil</span>
				</button>
								</div>
				</div>
				</div>
				</div>
				</div>
				`).join('');
			alpineMenu(rolesContainer);

			document.querySelectorAll('.delete-role').forEach(btn => {
				btn.addEventListener('click', function() {
					deleteRole(this.dataset.id);
				});
			});
		}

		function updatePagination() {
			const start = (currentPage - 1) * perPage + 1;
			const end = Math.min(currentPage * perPage, filteredRecords);
			showingText.textContent = `${filteredRecords} kayıttan ${start} - ${end} arası gösteriliyor`;

			const totalPages = Math.ceil(filteredRecords / perPage);

			prevButton.disabled = currentPage === 1;
			nextButton.disabled = currentPage >= totalPages;

			const maxPages = 5;
			let startPage = Math.max(1, currentPage - Math.floor(maxPages / 2));
			let endPage = Math.min(totalPages, startPage + maxPages - 1);

			if (endPage - startPage < maxPages - 1) {
				startPage = Math.max(1, endPage - maxPages + 1);
			}

			let pagesHTML = '';
			for (let i = startPage; i <= endPage; i++) {
				pagesHTML += `
				<button class="page-btn w-8 h-8 text-sm border ${i === currentPage 
					? 'border-blue-600 bg-blue-600 text-white' 
					: 'border-surface-200 bg-surface-0 text-text-secondary hover:bg-surface-100'
				} rounded-md transition-colors" data-page="${i}">${i}</button>
				`;
			}
			pageNumbers.innerHTML = pagesHTML;

			document.querySelectorAll('.page-btn').forEach(btn => {
				btn.addEventListener('click', function() {
					currentPage = parseInt(this.dataset.page);
					loadRoles();
				});
			});
		}

		function showLoading() {
			loadingState.classList.remove('hidden');
			rolesContainer.innerHTML = '';
			emptyState.classList.add('hidden');
		}

		function hideLoading() {
			loadingState.classList.add('hidden');
		}

		async function deleteRole(roleId) {
			

				confirmDelete({
					title: 'Rolü Sil',
					message: 'Bu rolü silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.',
					confirmText: 'Sil',
					cancelText: 'İptal',
					onConfirm: async () => {

						try {
							const response = await fetch(`/api/roles/${roleId}`, {
								method: 'DELETE',
								headers: {
									'Authorization': 'Bearer ' + token,
									'Accept': 'application/json'
								}
							});

							const data = await response.json();

							if (response.ok && data.success) {
								toastr.success('Rol başarıyla silindi!');
								loadRoles();
							} else {
								toastr.error(data.message || 'Rol silinirken bir hata oluştu.');
							}
						} catch (error) {
							console.error('Error deleting role:', error);
							toastr.error('Rol silinirken bir hata oluştu.');
						}


					}
				});
			

			

		}

		let searchDebounce;
		searchInput.addEventListener('input', function() {
			clearTimeout(searchDebounce);
			searchDebounce = setTimeout(() => {
				searchQuery = this.value;
				currentPage = 1;
				loadRoles();
			}, 300);
		});

		statusFilterSelect.addEventListener('change', function() {
			statusFilter = this.value;
			currentPage = 1;
			loadRoles();
		});

		resetButton.addEventListener('click', function() {
			searchInput.value = '';
			statusFilterSelect.value = '';
			searchQuery = '';
			statusFilter = '';
			currentPage = 1;
			loadRoles();
		});

		prevButton.addEventListener('click', function() {
			if (currentPage > 1) {
				currentPage--;
				loadRoles();
			}
		});

		nextButton.addEventListener('click', function() {
			const totalPages = Math.ceil(filteredRecords / perPage);
			if (currentPage < totalPages) {
				currentPage++;
				loadRoles();
			}
		});

		loadRoles();
	}

export function rolOlusturKur(allPermissions) {
		const token = localStorage.getItem('token');

		const form = document.getElementById('role-form');
		const nameInput = document.getElementById('name');
		const slugInput = document.getElementById('slug');
		const descriptionInput = document.getElementById('description');
		const isActiveCheckbox = document.getElementById('is_active');
		const permissionSearch = document.getElementById('permission-search');
		const permissionsContainer = document.getElementById('permissions-container');
		const selectAllBtn = document.getElementById('select-all');
		const deselectAllBtn = document.getElementById('deselect-all');

		
allPermissions = allPermissions || [];
		let selectedPermissions = new Set();
		let slugDebounce;

		nameInput.addEventListener('input', function() {
			clearTimeout(slugDebounce);
			const nameValue = this.value;
			
			document.getElementById('role-name-display').textContent = nameValue || 'Yeni Rol';
			
			slugDebounce = setTimeout(() => {
				const slug = nameValue
					.toLowerCase()
					.replace(/ğ/g, 'g')
					.replace(/ü/g, 'u')
					.replace(/ş/g, 's')
					.replace(/ı/g, 'i')
					.replace(/ö/g, 'o')
					.replace(/ç/g, 'c')
					.replace(/[^a-z0-9]+/g, '-')
					.replace(/^-+|-+$/g, '');
				slugInput.value = slug;
			
			}, 150);
		});

		function renderPermissions(visiblePermissions) {
			const grouped = {};
			visiblePermissions.forEach(p => {
				if (!grouped[p.category]) grouped[p.category] = [];
				grouped[p.category].push(p);
			});

			permissionsContainer.innerHTML = Object.keys(grouped).sort().map(category => `
				<div class="border border-surface-200 rounded-lg p-4">
					<div class="flex items-center justify-between mb-3">
						<h4 class="font-semibold text-text-primary flex items-center">
							<span class="material-icons text-base mr-2" aria-hidden="true">folder</span>
							${izinGrupAdi(category)}
						</h4>
						<label class="flex items-center cursor-pointer">
							<input type="checkbox" class="category-checkbox rounded border-gray-300 dark:border-gray-600 text-brand-600 dark:text-brand-400 focus:ring-brand-600 cursor-pointer" data-category="${category}">
							<span class="ml-2 text-xs text-text-secondary">Tümü</span>
						</label>
					</div>
					<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
						${grouped[category].map(p => `
							<label class="flex items-start gap-2 p-2 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded cursor-pointer">
								<input type="checkbox" value="${p.id}" 
								${selectedPermissions.has(p.id) ? 'checked' : ''}
								class="permission-checkbox mt-0.5 rounded border-gray-300 dark:border-gray-600 text-brand-600 dark:text-brand-400 focus:ring-brand-600 cursor-pointer" 
								data-category="${category}">
								<div class="flex-1 min-w-0">
									<div class="text-sm text-text-primary">${esc(p.name)}</div>
									<div class="text-xs text-text-muted font-mono truncate">${p.slug}</div>
								</div>
							</label>
						`).join('')}
					</div>
				</div>
			`).join('');

			updateCategoryCheckboxes();
			attachPermissionEvents();
		}

		function attachPermissionEvents() {
			document.querySelectorAll('.category-checkbox').forEach(cb => {
				cb.addEventListener('change', function() {
					const category = this.dataset.category;
					const isChecked = this.checked;
					
					allPermissions.forEach(p => {
						if (p.category === category) {
							if (isChecked) selectedPermissions.add(p.id);
							else selectedPermissions.delete(p.id);
						}
					});

					document.querySelectorAll(`.permission-checkbox[data-category="${category}"]`).forEach(pcb => {
						pcb.checked = isChecked;
					});
				});
			});

			document.querySelectorAll('.permission-checkbox').forEach(cb => {
				cb.addEventListener('change', function() {
					const permId = parseInt(this.value);
					if (this.checked) selectedPermissions.add(permId);
					else selectedPermissions.delete(permId);
					
					updateCategoryCheckboxes();
				});
			});
		}

		function updateCategoryCheckboxes() {
			document.querySelectorAll('.category-checkbox').forEach(cb => {
				const category = cb.dataset.category;
				const categoryPerms = allPermissions.filter(p => p.category === category);
				const categoryIds = categoryPerms.map(p => p.id);
				
				const checkedInCategory = categoryIds.filter(id => selectedPermissions.has(id));
				
				cb.checked = checkedInCategory.length === categoryIds.length && categoryIds.length > 0;
				cb.indeterminate = checkedInCategory.length > 0 && checkedInCategory.length < categoryIds.length;
			});
		}

		permissionSearch.addEventListener('input', function() {
			const search = this.value.toLowerCase();
			const filtered = allPermissions.filter(p => 
				trIcerir(p.name, search) || 
				trIcerir(p.slug, search) ||
				trIcerir(p.category, search) ||
				trIcerir(izinGrupAdi(p.category), search)
			);
			renderPermissions(filtered);
		});

		selectAllBtn.addEventListener('click', function() {
			allPermissions.forEach(p => selectedPermissions.add(p.id));
			document.querySelectorAll('.permission-checkbox').forEach(cb => cb.checked = true);
			updateCategoryCheckboxes();
		});

		deselectAllBtn.addEventListener('click', function() {
			selectedPermissions.clear();
			document.querySelectorAll('.permission-checkbox').forEach(cb => cb.checked = false);
			updateCategoryCheckboxes();
		});

		function clearErrors() {
			document.querySelectorAll('.error-message').forEach(el => {
				el.classList.add('hidden');
				el.textContent = '';
			});
			document.querySelectorAll('input, textarea').forEach(el => {
				el.classList.remove('border-red-500');
			});
		}

		function showError(fieldId, message) {
			
			if (/^permissions(\.|$)/.test(fieldId)) fieldId = 'permissions-container';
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
			submitBtn.innerHTML = '<span class="material-icons text-base mr-2 animate-spin" aria-hidden="true">refresh</span>Oluşturuluyor...';

			const permissions = Array.from(selectedPermissions);

			const formData = {
				name: nameInput.value.trim(),
				slug: slugInput.value.trim(),
				description: descriptionInput.value.trim(),
				is_active: isActiveCheckbox.checked,
				permissions: permissions
			};

			try {
				sessionStorage.setItem('roles_success', 'Rol başarıyla oluşturuldu!');
			} catch (e) {}

			try {
				const controller = new AbortController();
				const timeoutId = setTimeout(() => controller.abort(), 10000);

				const response = await fetch('/api/roles', {
					method: 'POST',
					headers: {
						'Authorization': 'Bearer ' + token,
						'Content-Type': 'application/json',
						'Accept': 'application/json'
					},
					body: JSON.stringify(formData),
					signal: controller.signal
				});

				clearTimeout(timeoutId);
				const data = await response.json();

				if (response.ok && data.success) {
					window.location.href = '/admin/roles';
				} else {
					try {
						sessionStorage.removeItem('roles_success');
					} catch (e) {}

					if (data.errors) {
						
						Object.keys((!window.duzlemFormHata || window.duzlemFormHata.otomatik === false) ? data.errors : {}).forEach(key => {
							const errorMessage = Array.isArray(data.errors[key]) 
								? data.errors[key][0] 
								: data.errors[key];
							showError(key, errorMessage);
						});
						toastr.error('Lütfen form hatalarını düzeltin.', 'Doğrulama Hatası');
					} else {
						toastr.error(data.message || 'Rol oluşturulurken bir hata oluştu.', 'Hata');
					}
					
					submitBtn.disabled = false;
					submitBtn.innerHTML = originalBtnText;
				}
			} catch (error) {
				try {
					sessionStorage.removeItem('roles_success');
				} catch (e) {}

				if (error.name === 'AbortError') {
					toastr.error('İşlem zaman aşımına uğradı. Lütfen tekrar deneyin.', 'Hata');
				} else {
					console.error('Error creating role:', error);
					toastr.error('Rol oluşturulurken bir hata oluştu.', 'Hata');
				}
				submitBtn.disabled = false;
				submitBtn.innerHTML = originalBtnText;
			}
		});

		renderPermissions(allPermissions);
	}

export function rolDetayKur(roleData, roleId, allPermissions) {
		const token = localStorage.getItem('token');

		document.getElementById('edit-btn').href = `/admin/roles/${roleId}/edit`;

		allPermissions = allPermissions || [];

		function loadRoleData() {
			try {
				const role = roleData;

				
				
				document.getElementById('breadcrumb-user-name').textContent = role.name;
				document.getElementById('role-name').textContent = role.name;
				document.getElementById('role-slug').textContent = role.slug;

				document.getElementById('role-description').textContent = role.description || 'Açıklama yok';

				const statusBadge = document.getElementById('status-badge');
				if (role.is_active) {
					statusBadge.textContent = 'Aktif';
					statusBadge.className = 'px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
				} else {
					statusBadge.textContent = 'Pasif';
					statusBadge.className = 'px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
				}

				const defaultBadge = document.getElementById('default-badge');
				if (role.is_default) {
					defaultBadge.textContent = 'Evet';
					defaultBadge.className = 'px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
				} else {
					defaultBadge.textContent = 'Hayır';
					defaultBadge.className = 'px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
				}

				document.getElementById('permissions-count').textContent = role.permissions?.length || 0;
				
				
				document.getElementById('users-count').textContent = role.users_count ?? 0;

				document.getElementById('created-at').textContent = new Date(role.created_at).toLocaleString('tr-TR');
				document.getElementById('updated-at').textContent = new Date(role.updated_at).toLocaleString('tr-TR');

				if (role.permissions && role.permissions.length > 0) {
					allPermissions = role.permissions;
					renderPermissions(allPermissions);
				} else {
					document.getElementById('no-permissions').classList.remove('hidden');
				}
			} catch (error) {
				console.error('Error loading role data:', error);
				toastr.error('Rol verileri yüklenirken bir hata oluştu.', 'Hata');
			}
		}

		function renderPermissions(permissions) {
			const container = document.getElementById('permissions-container');
			
			if (permissions.length === 0) {
				container.innerHTML = '';
				document.getElementById('no-permissions').classList.remove('hidden');
				return;
			}

			document.getElementById('no-permissions').classList.add('hidden');

			const grouped = {};
			permissions.forEach(p => {
				if (!grouped[p.category]) grouped[p.category] = [];
				grouped[p.category].push(p);
			});

			container.innerHTML = Object.keys(grouped).sort().map(category => `
				<div class="border border-surface-200 rounded-lg p-4">
				<h4 class="font-semibold text-text-primary mb-3 flex items-center">
				<span class="material-icons text-base mr-2" aria-hidden="true">folder</span>
				${izinGrupAdi(category)}
				</h4>
				<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
				${grouped[category].map(p => `
					<div class="flex items-start gap-2 text-sm p-2 bg-surface-50 rounded">
					<span class="material-icons text-green-600 dark:text-green-400 text-base mt-0.5" aria-hidden="true">check_circle</span>
					<div class="flex-1 min-w-0">
					<div class="text-text-primary font-medium">${esc(p.name)}</div>
					<div class="text-xs text-text-muted font-mono truncate">${p.slug}</div>
					</div>
					</div>
					`).join('')}
				</div>
				</div>
				`).join('');
		}

		document.getElementById('permission-search').addEventListener('input', function() {
			const search = this.value.toLowerCase();
			const filtered = allPermissions.filter(p => 
				trIcerir(p.name, search) || 
				trIcerir(p.slug, search) ||
				trIcerir(p.category, search) ||
				trIcerir(izinGrupAdi(p.category), search)
				);
			renderPermissions(filtered);
		});

		loadRoleData();
	}

export function rolDuzenleKur(roleData, roleId, allPermissions) {
		const token = localStorage.getItem('token');

		const form = document.getElementById('role-form');
		const nameInput = document.getElementById('name');
		const slugInput = document.getElementById('slug');
		const descriptionInput = document.getElementById('description');
		const isActiveCheckbox = document.getElementById('is_active');
		const permissionSearch = document.getElementById('permission-search');
		const permissionsContainer = document.getElementById('permissions-container');
		const selectAllBtn = document.getElementById('select-all');
		const deselectAllBtn = document.getElementById('deselect-all');

		
		allPermissions = allPermissions || [];
		
		let selectedPermissions = new Set();

		
		nameInput.addEventListener('input', function() {
			document.getElementById('role-name-display').textContent = this.value || 'Rol Adı';
		});

		function loadRoleData() {
			try {
				const role = roleData;

				nameInput.value = role.name || '';
				slugInput.value = role.slug || '';
				descriptionInput.value = role.description || '';
				isActiveCheckbox.checked = role.is_active ?? true;

				const breadcrumbName = document.getElementById('breadcrumb-user-name');
				breadcrumbName.classList.remove('animate-pulse', 'bg-gray-200', 'dark:bg-gray-600', 'dark:bg-gray-700', 'h-5', 'w-24', 'rounded');
				breadcrumbName.textContent = role.name || '';

				const displayName = document.getElementById('role-name-display');
				displayName.classList.remove('animate-pulse', 'bg-gray-200', 'dark:bg-gray-600', 'dark:bg-gray-700', 'h-8', 'w-3/4', 'rounded', 'mx-auto');
				displayName.textContent = role.name || 'Rol Adı';

				selectedPermissions = new Set(role.permissions ? role.permissions.map(p => p.id) : []);

				renderPermissions(allPermissions);
			} catch (error) {
				console.error('Error loading role data:', error);
				toastr.error('Rol verileri yüklenirken bir hata oluştu.', 'Hata');
			}
		}

		function renderPermissions(visiblePermissions) {
			const grouped = {};
			visiblePermissions.forEach(p => {
				if (!grouped[p.category]) grouped[p.category] = [];
				grouped[p.category].push(p);
			});

			permissionsContainer.innerHTML = Object.keys(grouped).sort().map(category => `
				<div class="border border-surface-200 rounded-lg p-4">
					<div class="flex items-center justify-between mb-3">
						<h4 class="font-semibold text-text-primary flex items-center">
							<span class="material-icons text-base mr-2" aria-hidden="true">folder</span>
							${izinGrupAdi(category)}
						</h4>
						<label class="flex items-center cursor-pointer">
							<input type="checkbox" class="category-checkbox rounded border-gray-300 dark:border-gray-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500 cursor-pointer" data-category="${category}">
							<span class="ml-2 text-xs text-text-secondary">Tümü</span>
						</label>
					</div>
					<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
						${grouped[category].map(p => `
							<label class="flex items-start gap-2 p-2 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded cursor-pointer">
								<input type="checkbox" value="${p.id}" 
								${selectedPermissions.has(p.id) ? 'checked' : ''}
								class="permission-checkbox mt-0.5 rounded border-gray-300 dark:border-gray-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500 cursor-pointer" 
								data-category="${category}">
								<div class="flex-1 min-w-0">
									<div class="text-sm text-text-primary">${esc(p.name)}</div>
									<div class="text-xs text-text-muted font-mono truncate">${p.slug}</div>
								</div>
							</label>
						`).join('')}
					</div>
				</div>
			`).join('');

			updateCategoryCheckboxes();
			attachPermissionEvents();
		}

		function attachPermissionEvents() {
			document.querySelectorAll('.category-checkbox').forEach(cb => {
				cb.addEventListener('change', function() {
					const category = this.dataset.category;
					const isChecked = this.checked;
					
					allPermissions.forEach(p => {
						if (p.category === category) {
							if (isChecked) selectedPermissions.add(p.id);
							else selectedPermissions.delete(p.id);
						}
					});

					document.querySelectorAll(`.permission-checkbox[data-category="${category}"]`).forEach(pcb => {
						pcb.checked = isChecked;
					});
				});
			});

			document.querySelectorAll('.permission-checkbox').forEach(cb => {
				cb.addEventListener('change', function() {
					const permId = parseInt(this.value);
					if (this.checked) selectedPermissions.add(permId);
					else selectedPermissions.delete(permId);
					
					updateCategoryCheckboxes();
				});
			});
		}

		function updateCategoryCheckboxes() {
			document.querySelectorAll('.category-checkbox').forEach(cb => {
				const category = cb.dataset.category;
				const categoryPerms = allPermissions.filter(p => p.category === category);
				const categoryIds = categoryPerms.map(p => p.id);
				
				const checkedInCategory = categoryIds.filter(id => selectedPermissions.has(id));
				
				cb.checked = checkedInCategory.length === categoryIds.length && categoryIds.length > 0;
				cb.indeterminate = checkedInCategory.length > 0 && checkedInCategory.length < categoryIds.length;
			});
		}

		permissionSearch.addEventListener('input', function() {
			const search = this.value.toLowerCase();
			const filtered = allPermissions.filter(p => 
				trIcerir(p.name, search) || 
				trIcerir(p.slug, search) ||
				trIcerir(p.category, search) || trIcerir(izinGrupAdi(p.category), search)
			);
			renderPermissions(filtered);
		});

		selectAllBtn.addEventListener('click', function() {
			allPermissions.forEach(p => selectedPermissions.add(p.id));
			document.querySelectorAll('.permission-checkbox').forEach(cb => cb.checked = true);
			updateCategoryCheckboxes();
		});

		deselectAllBtn.addEventListener('click', function() {
			selectedPermissions.clear();
			document.querySelectorAll('.permission-checkbox').forEach(cb => cb.checked = false);
			updateCategoryCheckboxes();
		});

		function clearErrors() {
			document.querySelectorAll('.error-message').forEach(el => {
				el.classList.add('hidden');
				el.textContent = '';
			});
			document.querySelectorAll('input, textarea').forEach(el => {
				el.classList.remove('border-red-500');
			});
		}

		function showError(fieldId, message) {
			
			if (/^permissions(\.|$)/.test(fieldId)) fieldId = 'permissions-container';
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

			const permissions = Array.from(selectedPermissions);

			if (allPermissions.length === 0) {
				toastr.error('İzinler henüz yüklenmedi. Lütfen bekleyin.', 'Hata');
				submitBtn.disabled = false;
				submitBtn.innerHTML = originalBtnText;
				return;
			}

			const formData = {
				name: nameInput.value.trim(),
				slug: slugInput.value.trim(),
				description: descriptionInput.value.trim(),
				is_active: isActiveCheckbox.checked,
				permissions: permissions
			};

			try {
				sessionStorage.setItem('roles_success', 'Rol başarıyla güncellendi!');
			} catch (e) {}

			try {
				const controller = new AbortController();
				const timeoutId = setTimeout(() => controller.abort(), 10000);

				const response = await fetch(`/api/roles/${roleId}`, {
					method: 'PUT',
					headers: {
						'Authorization': 'Bearer ' + token,
						'Content-Type': 'application/json',
						'Accept': 'application/json'
					},
					body: JSON.stringify(formData),
					signal: controller.signal
				});

				clearTimeout(timeoutId);
				const data = await response.json();

				if (response.ok && data.success) {
					window.location.href = '/admin/roles';
				} else {
					try {
						sessionStorage.removeItem('roles_success');
					} catch (e) {}

					if (data.errors) {
						
						Object.keys((!window.duzlemFormHata || window.duzlemFormHata.otomatik === false) ? data.errors : {}).forEach(key => {
							const errorMessage = Array.isArray(data.errors[key]) 
								? data.errors[key][0] 
								: data.errors[key];
							showError(key, errorMessage);
						});
						toastr.error('Lütfen form hatalarını düzeltin.', 'Doğrulama Hatası');
					} else {
						toastr.error(data.message || 'Rol güncellenirken bir hata oluştu.', 'Hata');
					}
					
					submitBtn.disabled = false;
					submitBtn.innerHTML = originalBtnText;
				}
			} catch (error) {
				try {
					sessionStorage.removeItem('roles_success');
				} catch (e) {}

				if (error.name === 'AbortError') {
					toastr.error('İşlem zaman aşımına uğradı. Lütfen tekrar deneyin.', 'Hata');
				} else {
					console.error('Error updating role:', error);
					toastr.error('Rol güncellenirken bir hata oluştu.', 'Hata');
				}
				submitBtn.disabled = false;
				submitBtn.innerHTML = originalBtnText;
			}
		});

		document.getElementById('duplicateBtn').addEventListener('click', function() {
			window.location.href = `/admin/roles/${roleId}/save-as`;
		});

		loadRoleData();
	}

export function rolKopyaKur(roleData, roleId, allPermissions) {
		const token = localStorage.getItem('token');

		const form = document.getElementById('role-form');
		const nameInput = document.getElementById('name');
		const slugInput = document.getElementById('slug');
		const descriptionInput = document.getElementById('description');
		const isActiveCheckbox = document.getElementById('is_active');
		const permissionSearch = document.getElementById('permission-search');
		const permissionsContainer = document.getElementById('permissions-container');
		const selectAllBtn = document.getElementById('select-all');
		const deselectAllBtn = document.getElementById('deselect-all');

		allPermissions = allPermissions || [];
		let selectedPermissions = new Set();
		let slugDebounce;

		nameInput.addEventListener('input', function() {
			clearTimeout(slugDebounce);
			const nameValue = this.value;
			
			document.getElementById('role-name-display').textContent = nameValue || 'Rol Adı';
			
			slugDebounce = setTimeout(() => {
				const slug = nameValue
					.toLowerCase()
					.replace(/ğ/g, 'g')
					.replace(/ü/g, 'u')
					.replace(/ş/g, 's')
					.replace(/ı/g, 'i')
					.replace(/ö/g, 'o')
					.replace(/ç/g, 'c')
					.replace(/[^a-z0-9]+/g, '-')
					.replace(/^-+|-+$/g, '');
				slugInput.value = slug;
			
			}, 150);
		});

		function loadRoleData() {
			try {
				const role = roleData;

				nameInput.value = (role.name || '') + ' (Kopya)';
				slugInput.value = (role.slug || '') + '-copy';
				descriptionInput.value = role.description || '';
				isActiveCheckbox.checked = role.is_active ?? true;
				
				const breadcrumbName = document.getElementById('breadcrumb-user-name');
				breadcrumbName.classList.remove('animate-pulse', 'bg-gray-200', 'dark:bg-gray-600', 'dark:bg-gray-700', 'h-5', 'w-24', 'rounded');
				breadcrumbName.textContent = role.name || '';

				const displayName = document.getElementById('role-name-display');
				displayName.classList.remove('animate-pulse', 'bg-gray-200', 'dark:bg-gray-600', 'dark:bg-gray-700', 'h-8', 'w-3/4', 'rounded', 'mx-auto');
				displayName.textContent = nameInput.value;

				selectedPermissions = new Set(role.permissions ? role.permissions.map(p => p.id) : []);

				renderPermissions(allPermissions);
			} catch (error) {
				console.error('Error loading role data:', error);
				toastr.error('Rol verileri yüklenirken bir hata oluştu.', 'Hata');
			}
		}

		function renderPermissions(visiblePermissions) {
			const grouped = {};
			visiblePermissions.forEach(p => {
				if (!grouped[p.category]) grouped[p.category] = [];
				grouped[p.category].push(p);
			});

			permissionsContainer.innerHTML = Object.keys(grouped).sort().map(category => `
				<div class="border border-surface-200 rounded-lg p-4">
					<div class="flex items-center justify-between mb-3">
						<h4 class="font-semibold text-text-primary flex items-center">
							<span class="material-icons text-base mr-2" aria-hidden="true">folder</span>
							${izinGrupAdi(category)}
						</h4>
						<label class="flex items-center cursor-pointer">
							<input type="checkbox" class="category-checkbox rounded border-gray-300 dark:border-gray-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500 cursor-pointer" data-category="${category}">
							<span class="ml-2 text-xs text-text-secondary">Tümü</span>
						</label>
					</div>
					<div class="grid grid-cols-1 md:grid-cols-2 gap-2">
						${grouped[category].map(p => `
							<label class="flex items-start gap-2 p-2 hover:bg-gray-50 dark:hover:bg-gray-700/50 rounded cursor-pointer">
								<input type="checkbox" value="${p.id}" 
								${selectedPermissions.has(p.id) ? 'checked' : ''}
								class="permission-checkbox mt-0.5 rounded border-gray-300 dark:border-gray-600 text-blue-600 dark:text-blue-400 focus:ring-blue-500 cursor-pointer" 
								data-category="${category}">
								<div class="flex-1 min-w-0">
									<div class="text-sm text-text-primary">${esc(p.name)}</div>
									<div class="text-xs text-text-muted font-mono truncate">${p.slug}</div>
								</div>
							</label>
						`).join('')}
					</div>
				</div>
			`).join('');

			updateCategoryCheckboxes();
			attachPermissionEvents();
		}

		function attachPermissionEvents() {
			document.querySelectorAll('.category-checkbox').forEach(cb => {
				cb.addEventListener('change', function() {
					const category = this.dataset.category;
					const isChecked = this.checked;
					
					allPermissions.forEach(p => {
						if (p.category === category) {
							if (isChecked) selectedPermissions.add(p.id);
							else selectedPermissions.delete(p.id);
						}
					});

					document.querySelectorAll(`.permission-checkbox[data-category="${category}"]`).forEach(pcb => {
						pcb.checked = isChecked;
					});
				});
			});

			document.querySelectorAll('.permission-checkbox').forEach(cb => {
				cb.addEventListener('change', function() {
					const permId = parseInt(this.value);
					if (this.checked) selectedPermissions.add(permId);
					else selectedPermissions.delete(permId);
					
					updateCategoryCheckboxes();
				});
			});
		}

		function updateCategoryCheckboxes() {
			document.querySelectorAll('.category-checkbox').forEach(cb => {
				const category = cb.dataset.category;
				const categoryPerms = allPermissions.filter(p => p.category === category);
				const categoryIds = categoryPerms.map(p => p.id);
				
				const checkedInCategory = categoryIds.filter(id => selectedPermissions.has(id));
				
				cb.checked = checkedInCategory.length === categoryIds.length && categoryIds.length > 0;
				cb.indeterminate = checkedInCategory.length > 0 && checkedInCategory.length < categoryIds.length;
			});
		}

		permissionSearch.addEventListener('input', function() {
			const search = this.value.toLowerCase();
			const filtered = allPermissions.filter(p => 
				trIcerir(p.name, search) || 
				trIcerir(p.slug, search) ||
				trIcerir(p.category, search) ||
				trIcerir(izinGrupAdi(p.category), search)
			);
			renderPermissions(filtered);
		});

		selectAllBtn.addEventListener('click', function() {
			allPermissions.forEach(p => selectedPermissions.add(p.id));
			document.querySelectorAll('.permission-checkbox').forEach(cb => cb.checked = true);
			updateCategoryCheckboxes();
		});

		deselectAllBtn.addEventListener('click', function() {
			selectedPermissions.clear();
			document.querySelectorAll('.permission-checkbox').forEach(cb => cb.checked = false);
			updateCategoryCheckboxes();
		});

		function clearErrors() {
			document.querySelectorAll('.error-message').forEach(el => {
				el.classList.add('hidden');
				el.textContent = '';
			});
			document.querySelectorAll('input, textarea').forEach(el => {
				el.classList.remove('border-red-500');
			});
		}

		function showError(fieldId, message) {
			
			if (/^permissions(\.|$)/.test(fieldId)) fieldId = 'permissions-container';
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

			const permissions = Array.from(selectedPermissions);

			if (allPermissions.length === 0) {
				toastr.error('İzinler henüz yüklenmedi. Lütfen bekleyin.', 'Hata');
				submitBtn.disabled = false;
				submitBtn.innerHTML = originalBtnText;
				return;
			}

			const formData = {
				name: nameInput.value.trim(),
				slug: slugInput.value.trim(),
				description: descriptionInput.value.trim(),
				is_active: isActiveCheckbox.checked,
				permissions: permissions
			};

			try {
				sessionStorage.setItem('roles_success', 'Yeni rol başarıyla oluşturuldu!');
			} catch (e) {}

			try {
				const controller = new AbortController();
				const timeoutId = setTimeout(() => controller.abort(), 10000);

				const response = await fetch(`/api/roles`, {
					method: 'POST',
					headers: {
						'Authorization': 'Bearer ' + token,
						'Content-Type': 'application/json',
						'Accept': 'application/json'
					},
					body: JSON.stringify(formData),
					signal: controller.signal
				});

				clearTimeout(timeoutId);
				const data = await response.json();

				if (response.ok && data.success) {
					window.location.href = '/admin/roles';
				} else {
					try {
						sessionStorage.removeItem('roles_success');
					} catch (e) {}

					if (data.errors) {
						
						Object.keys((!window.duzlemFormHata || window.duzlemFormHata.otomatik === false) ? data.errors : {}).forEach(key => {
							const errorMessage = Array.isArray(data.errors[key]) 
								? data.errors[key][0] 
								: data.errors[key];
							showError(key, errorMessage);
						});
						toastr.error('Lütfen form hatalarını düzeltin.', 'Doğrulama Hatası');
					} else {
						toastr.error(data.message || 'Rol oluşturulurken bir hata oluştu.', 'Hata');
					}
					
					submitBtn.disabled = false;
					submitBtn.innerHTML = originalBtnText;
				}
			} catch (error) {
				try {
					sessionStorage.removeItem('roles_success');
				} catch (e) {}

				if (error.name === 'AbortError') {
					toastr.error('İşlem zaman aşımına uğradı. Lütfen tekrar deneyin.', 'Hata');
				} else {
					console.error('Error creating role:', error);
					toastr.error('Rol oluşturulurken bir hata oluştu.', 'Hata');
				}
				submitBtn.disabled = false;
				submitBtn.innerHTML = originalBtnText;
			}
		});

		loadRoleData();
	}
