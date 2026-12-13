/* eslint-disable */
// @ts-nocheck
/* Orijinal Ürün & Hizmet sayfa betikleri birebir. Blade'in gömdüğü productId/productData parametre olarak gelir;
   DOMContentLoaded dinleyicileri betik sonunda sırayla çalıştırılır. */
function __kuyruk() { const k = []; return { ekle: (f) => k.push(f), calistir: () => k.forEach((f) => f()) }; }

export function urunListeKur() {
const __q = __kuyruk(); const __dcl = __q.ekle;

	const token = localStorage.getItem('token');
	let products = [];
	let currentPage = 1;
	let perPage = 25;
	let totalPages = 1;
	let total = 0;
	let filters = {
		service_query: '',
		department_name: '',
		price_min: '',
		price_max: '',
		inspection_duration: '',
		is_accredited: '',
		is_active: ''
	};
	let filterInputTimeout = null;

	function esc(s) { return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
	function fmtPrice(v) { return parseFloat(v || 0).toLocaleString('tr-TR', {minimumFractionDigits: 2}); }


async function loadProducts() {
	showLoading();

	try {
		const params = new URLSearchParams({
			start: (currentPage - 1) * perPage,
			length: perPage,
			draw: 1
		});

		Object.entries(filters).forEach(([key, value]) => {
			if (value !== '') {
				params.append(key, value);
			}
		});

		
		const _ver = loadProducts._v = (loadProducts._v || 0) + 1;
		const response = await fetch(`/api/products?${params}`, {
			headers: {
				'Authorization': 'Bearer ' + token,
				'Accept': 'application/json',
				'X-No-Loading': '1'
			}
		});

		const result = await response.json();
		if (_ver !== loadProducts._v) return;

		if (result.status === 'success' && result.data) {
			products = result.data.data;
			total = result.data.recordsFiltered;
			totalPages = Math.ceil(total / perPage);
			renderProducts();
			updatePagination();
			hideLoading();
		}
	} catch (error) {
		console.error('Error loading products:', error);
		hideLoading();
		showEmpty();
	}
}

function renderProducts() {
	const tbody = document.getElementById('products-table-body');
	const mobile = document.getElementById('products-mobile-cards');
	tbody.innerHTML = '';
	mobile.innerHTML = '';

	if (products.length === 0) {
		showEmpty();
		return;
	}

	document.getElementById('empty-state').classList.add('hidden');

	
	tbody.innerHTML = products.map(product => `
		<tr class="hover:bg-blue-50/40 dark:hover:bg-gray-700/40 transition-colors">
			<td class="px-4 lg:px-6 py-3">
				<div class="font-medium text-gray-900 dark:text-white">${esc(product.service_name)}</div>
				${product.description ? `<div class="text-xs text-text-muted mt-0.5 truncate max-w-[320px]" title="${esc(product.description)}">${esc(product.description.substring(0, 60))}${product.description.length > 60 ? '...' : ''}</div>` : ''}
			</td>
			<td class="px-4 lg:px-6 py-3 text-sm text-gray-700 dark:text-gray-300 hidden lg:table-cell">
				${product.department ? esc(product.department.name) : '<span class="text-gray-400 dark:text-gray-400">-</span>'}
			</td>
			<td class="px-4 lg:px-6 py-3 text-center whitespace-nowrap">
				<div class="font-semibold text-blue-600 dark:text-blue-400">${fmtPrice(product.price)} ₺</div>
				${product.has_multiple_points && product.additional_point_price ? `<div class="text-[11px] text-text-muted mt-0.5">+${fmtPrice(product.additional_point_price)} ₺/nokta</div>` : ''}
			</td>
			<td class="px-4 lg:px-6 py-3 text-center text-sm text-gray-700 dark:text-gray-300 hidden xl:table-cell">
				<span class="font-medium">${product.inspection_duration ?? 0}</span>
			</td>
			<td class="px-4 lg:px-6 py-3 text-center hidden lg:table-cell">
				<span class="inline-flex items-center justify-center px-2.5 py-1 text-xs font-bold rounded-md ${product.is_accredited ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}">
					${product.is_accredited ? 'AK' : 'KD'}
				</span>
			</td>
			<td class="px-4 lg:px-6 py-3 text-center">
				<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${product.is_active ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'}">
					<span class="w-1.5 h-1.5 rounded-full ${product.is_active ? 'bg-green-500' : 'bg-red-500'}"></span>
					${product.is_active ? 'Aktif' : 'Pasif'}
				</span>
			</td>
			<td class="px-4 lg:px-6 py-3 text-right">
				<div class="relative inline-block text-left dropdown-container">
					<button type="button" aria-label="İşlemler" aria-haspopup="true" class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 text-text-muted hover:text-gray-700 dark:hover:text-gray-200 transition-colors dropdown-toggle focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600" data-product-id="${product.id}">
						<span class="material-icons text-[20px]" aria-hidden="true">more_vert</span>
					</button>
					<div class="dropdown-menu hidden fixed z-[100] w-48 rounded-lg bg-white dark:bg-gray-800 shadow-xl border border-gray-200 dark:border-gray-700">
						<div class="py-1">
							<a href="/admin/products/${product.id}" class="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
								<span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>Görüntüle
							</a>
														<a href="/admin/products/${product.id}/edit" class="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors">
								<span class="material-icons text-base text-amber-600 dark:text-amber-400" aria-hidden="true">edit</span>Düzenle
							</a>
														<a href="/admin/products/${product.id}/save-as" class="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-green-50 dark:hover:bg-gray-700 transition-colors">
								<span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">content_copy</span>Farklı Kaydet
							</a>
														<div class="border-t border-gray-100 dark:border-gray-700 my-0.5"></div>
							<button type="button" onclick="deleteProduct(${product.id})" class="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-left transition-colors">
								<span class="material-icons text-base" aria-hidden="true">delete</span>Sil
							</button>
													</div>
					</div>
				</div>
			</td>
		</tr>
	`).join('');

	
	mobile.innerHTML = products.map(product => `
		<div class="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-3.5 hover:border-blue-300 dark:hover:border-blue-700 transition-colors">
			<div class="flex items-start justify-between gap-2 mb-2">
				<div class="min-w-0 flex-1">
					<div class="font-semibold text-gray-900 dark:text-white text-[14px] leading-tight">${esc(product.service_name)}</div>
					${product.description ? `<div class="text-[11px] text-text-muted mt-1 line-clamp-2">${esc(product.description.substring(0, 100))}${product.description.length > 100 ? '...' : ''}</div>` : ''}
				</div>
				<div class="relative shrink-0 dropdown-container">
					<button type="button" aria-label="İşlemler" aria-haspopup="true" class="w-11 h-11 -mt-2 -mr-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 inline-flex items-center justify-center text-text-muted dropdown-toggle focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600" data-product-id="${product.id}">
						<span class="material-icons text-[20px]" aria-hidden="true">more_vert</span>
					</button>
					<div class="dropdown-menu hidden fixed z-[100] w-48 rounded-lg bg-white dark:bg-gray-800 shadow-xl border border-gray-200 dark:border-gray-700">
						<div class="py-1">
							<a href="/admin/products/${product.id}" class="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700"><span class="material-icons text-base text-blue-600 dark:text-blue-400" aria-hidden="true">visibility</span>Görüntüle</a>
														<a href="/admin/products/${product.id}/edit" class="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700"><span class="material-icons text-base text-amber-600 dark:text-amber-400" aria-hidden="true">edit</span>Düzenle</a>
														<a href="/admin/products/${product.id}/save-as" class="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-green-50 dark:hover:bg-gray-700"><span class="material-icons text-base text-green-600 dark:text-green-400" aria-hidden="true">content_copy</span>Farklı Kaydet</a>
														<div class="border-t border-gray-100 dark:border-gray-700 my-0.5"></div>
							<button type="button" onclick="deleteProduct(${product.id})" class="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-left"><span class="material-icons text-base" aria-hidden="true">delete</span>Sil</button>
													</div>
					</div>
				</div>
			</div>

			<!-- Price + duration -->
			<div class="flex items-center flex-wrap gap-1.5 mb-2">
				<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300">
					<span class="material-icons text-[12px]" aria-hidden="true">payments</span>${fmtPrice(product.price)} ₺
				</span>
				${product.inspection_duration ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300"><span class="material-icons text-[12px]" aria-hidden="true">schedule</span>${product.inspection_duration} dk</span>` : ''}
				${product.department ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300"><span class="material-icons text-[12px]" aria-hidden="true">business</span>${esc(product.department.name)}</span>` : ''}
			</div>

			<!-- Status badges -->
			<div class="flex items-center flex-wrap gap-1.5 pt-2 border-t border-gray-100 dark:border-gray-700/60">
				<span class="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full ${product.is_active ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'}">
					<span class="w-1.5 h-1.5 rounded-full ${product.is_active ? 'bg-green-500' : 'bg-red-500'}"></span>${product.is_active ? 'Aktif' : 'Pasif'}
				</span>
				<span class="inline-flex items-center justify-center px-2 py-0.5 text-[11px] font-bold rounded-md ${product.is_accredited ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'}">
					${product.is_accredited ? 'Akredite' : 'Akredite Değil'}
				</span>
				${product.has_multiple_points && product.additional_point_price ? `<span class="text-[10px] text-text-muted">+${fmtPrice(product.additional_point_price)} ₺/nokta</span>` : ''}
			</div>
		</div>
	`).join('');

	initDropdowns();
}

function updatePagination() {
	const start = total > 0 ? (currentPage - 1) * perPage + 1 : 0;
	const end = Math.min(currentPage * perPage, total);

	document.getElementById('showing-text').textContent = `${total} kayıttan ${start} - ${end} arası gösteriliyor`;
	document.getElementById('showing-text-mobile').textContent = `${total} kayıttan ${start} - ${end} arası`;

	updatePaginationButtons(totalPages);
}

function updatePaginationButtons(totalPages) {
	const prevBtn = document.getElementById('prev-page');
	const nextBtn = document.getElementById('next-page');
	const pageNumbers = document.getElementById('page-numbers');

	prevBtn.disabled = currentPage === 1;
	nextBtn.disabled = currentPage >= totalPages || totalPages === 0;

	let pages = '';
	const maxVisible = 5;
	let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
	let endPage = Math.min(totalPages, startPage + maxVisible - 1);
	if (endPage - startPage < maxVisible - 1) startPage = Math.max(1, endPage - maxVisible + 1);

	for (let i = startPage; i <= endPage; i++) {
		pages += `<button onclick="goToPage(${i})" class="px-3 py-2 border ${i === currentPage ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600'} rounded-md transition-colors text-sm">${i}</button>`;
	}
	pageNumbers.innerHTML = pages;

	const prevBtnMobile = document.getElementById('prev-page-mobile');
	const nextBtnMobile = document.getElementById('next-page-mobile');
	const pageNumbersMobile = document.getElementById('page-numbers-mobile');
	prevBtnMobile.disabled = currentPage === 1;
	nextBtnMobile.disabled = currentPage >= totalPages || totalPages === 0;
	pageNumbersMobile.innerHTML = pages;
}

function goToPage(page) { currentPage = page; loadProducts(); }
function changePage(direction) {
	const newPage = currentPage + direction;
	if (newPage >= 1 && newPage <= totalPages) { currentPage = newPage; loadProducts(); }
}

function showLoading() {
	document.getElementById('loading-state').classList.remove('hidden');
	document.getElementById('empty-state').classList.add('hidden');
}
function hideLoading() { document.getElementById('loading-state').classList.add('hidden'); }

function showEmpty() {
	document.getElementById('products-table-body').innerHTML = `
		<tr><td colspan="7" class="px-6 py-12 text-center text-sm text-text-muted">Ürün/Hizmet bulunamadı</td></tr>`;
	document.getElementById('products-mobile-cards').innerHTML = `
		<div class="px-6 py-12 text-center text-sm text-text-muted bg-white dark:bg-gray-800 rounded-lg border border-dashed border-gray-300 dark:border-gray-600">Ürün/Hizmet bulunamadı</div>`;
}

async function deleteProduct(id) {
	confirmDelete({
		title: 'Ürün/Hizmeti Sil',
		message: 'Bu ürün/hizmeti silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.',
		confirmText: 'Sil',
		cancelText: 'İptal',
		onConfirm: async () => {
			try {
				const response = await fetch(`/api/products/${id}`, {
					method: 'DELETE',
					headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
				});
				const result = await response.json();
				if (result.status === 'success') {
					toastr.success('Ürün/Hizmet başarıyla silindi');
					await loadProducts();
				} else {
					toastr.error(result.message || 'Ürün/Hizmet silinirken hata oluştu');
				}
			} catch (error) {
				console.error('Error deleting product:', error);
				toastr.error('Ürün/Hizmet silinirken hata oluştu');
			}
		}
	});
}


function initDropdowns() {
	document.querySelectorAll('.dropdown-toggle').forEach(button => {
		button.addEventListener('click', function(e) {
			e.stopPropagation();
			const menu = this.nextElementSibling;
			document.querySelectorAll('.dropdown-menu').forEach(m => { if (m !== menu) m.classList.add('hidden'); });
			const isHidden = menu.classList.contains('hidden');
			if (isHidden) {
				window.duzlemMenuKonumla?.(this, menu);
			}
			menu.classList.toggle('hidden');
		});
	});
}

document.addEventListener('click', function(e) {
	if (!e.target.closest('.dropdown-container')) {
		document.querySelectorAll('.dropdown-menu').forEach(menu => menu.classList.add('hidden'));
	}
});
window.addEventListener('scroll', function() {
	document.querySelectorAll('.dropdown-menu').forEach(menu => menu.classList.add('hidden'));
}, true);


document.getElementById('per-page').addEventListener('change', () => {
	perPage = parseInt(document.getElementById('per-page').value);
	currentPage = 1;
	loadProducts();
});


document.querySelectorAll('.column-filter-input').forEach(input => {
	input.addEventListener('input', (e) => {
		const key = e.target.dataset.filterKey;
		clearTimeout(filterInputTimeout);
		filterInputTimeout = setTimeout(() => {
			filters[key] = e.target.value;
			
			document.querySelectorAll(`[data-filter-key="${key}"]`).forEach(el => {
				if (el !== e.target && el.value !== e.target.value) el.value = e.target.value;
			});
			currentPage = 1;
			loadProducts();
		}, 300);
	});
});

document.querySelectorAll('.column-filter-select').forEach(select => {
	select.addEventListener('change', (e) => {
		const key = e.target.dataset.filterKey;
		filters[key] = e.target.value;
		document.querySelectorAll(`[data-filter-key="${key}"]`).forEach(el => {
			if (el !== e.target && el.value !== e.target.value) el.value = e.target.value;
		});
		currentPage = 1;
		loadProducts();
	});
});

document.getElementById('reset-filters').addEventListener('click', () => {
	filters = {
		service_query: '', department_name: '', price_min: '', price_max: '',
		inspection_duration: '', is_accredited: '', is_active: ''
	};
	document.querySelectorAll('.column-filter-input, .column-filter-select').forEach(el => { el.value = ''; });
	currentPage = 1;
	loadProducts();
});

document.getElementById('prev-page').addEventListener('click', () => changePage(-1));
document.getElementById('next-page').addEventListener('click', () => changePage(1));
document.getElementById('prev-page-mobile').addEventListener('click', () => changePage(-1));
document.getElementById('next-page-mobile').addEventListener('click', () => changePage(1));

__dcl( async () => {
	const successMsg = sessionStorage.getItem('products_success');
	if (successMsg) {
		toastr.success(successMsg);
		sessionStorage.removeItem('products_success');
	}
	await loadProducts();
});

/* products-transfer.js */
(function(){"use strict";function bildir(tur,mesaj){window.toastr&&window.toastr[tur]&&window.toastr[tur](mesaj)}__dcl(function(){var dugme=document.getElementById("products-export-btn");dugme&&dugme.addEventListener("click",async function(){var params=new URLSearchParams;document.querySelectorAll("[data-filter-key]").forEach(function(el){el.value!==""&&params.set(el.getAttribute("data-filter-key"),el.value)}),dugme.disabled=!0;try{var yanit=await fetch("/api/products/export?"+params.toString(),{credentials:"same-origin",headers:{Authorization:"Bearer "+(localStorage.getItem("token")||""),Accept:"text/csv"}});if(!yanit.ok)throw new Error(yanit.status===429?"Çok sık istek; biraz bekleyin.":"Dışa aktarma başarısız.");var blob=await yanit.blob(),url=window.URL.createObjectURL(blob),a=document.createElement("a");a.href=url,a.download="urunler-"+new Date().toISOString().slice(0,10)+".csv",document.body.appendChild(a),a.click(),a.remove(),window.URL.revokeObjectURL(url),bildir("success","Ürün listesi indirildi.")}catch(e){bildir("error",e.message||"Dışa aktarma hatası.")}finally{dugme.disabled=!1}})})})();
	window.deleteProduct = deleteProduct; window.goToPage = goToPage; // satır içi onclick'ler için

__q.calistir();
}

export function urunOlusturKur() {
const __q = __kuyruk(); const __dcl = __q.ekle;

	const AUTH_TOKEN = localStorage.getItem('token');
	
	
	document.getElementById('has-multiple-points').addEventListener('change', function() {
		const container = document.getElementById('additional-point-price-container');
		if (this.checked) {
			container.classList.remove('hidden');
		} else {
			container.classList.add('hidden');
			document.getElementById('additional-point-price').value = '';
			document.getElementById('additional-point-duration').value = '';
		}
	});

	
	document.getElementById('product-form').addEventListener('submit', async (e) => {
		e.preventDefault();
		
		const submitBtn = document.getElementById('submit-btn');
		const submitIcon = document.getElementById('submit-icon');
		const submitText = document.getElementById('submit-text');
		
		if (submitBtn.disabled) return;
		
		
		const formData = {
			service_name: document.getElementById('service-name').value,
			service_code: document.getElementById('service-code').value || null,
			
			department_id: document.getElementById('department-id').value,
			description: document.getElementById('description').value || null,
			control_period: parseInt(document.getElementById('control-period').value),
			is_accredited: document.getElementById('is-accredited').checked,
			inspection_duration: parseInt(document.getElementById('inspection-duration').value),
			price: parseFloat(document.getElementById('price').value) || 0,
			tax_rate: (v => Number.isFinite(v) ? v : 20)(parseFloat(document.getElementById('tax-rate').value)),
			has_multiple_points: document.getElementById('has-multiple-points').checked,
			additional_point_price: document.getElementById('has-multiple-points').checked ?
				(document.getElementById('additional-point-price').value ? parseFloat(document.getElementById('additional-point-price').value) : null) : null,
			
			additional_point_duration: document.getElementById('has-multiple-points').checked
				? (document.getElementById('additional-point-duration').value !== ''
					? parseInt(document.getElementById('additional-point-duration').value, 10) : null)
				: null,
			is_active: document.getElementById('is-active').checked
		};

		
		submitBtn.disabled = true;
		submitIcon.classList.add('animate-spin');
		submitText.textContent = 'Kaydediliyor...';

		try {
			const response = await fetch('/api/products', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'Authorization': `Bearer ${AUTH_TOKEN}`,
					'Accept': 'application/json'
				},
				body: JSON.stringify(formData)
			});
			
			const result = await response.json();
			
			if (result.status === 'success') {
				document.getElementById('product-form')?.dispatchEvent(new CustomEvent('autosave:clear'));
				sessionStorage.setItem('products_success', 'Ürün/Hizmet başarıyla oluşturuldu');
				window.location.href = '/admin/products';
			} else {
				throw result;
			}
		} catch (error) {
			console.error('Error:', error);
			if (error.errors) {
				
				
				toastr.error('Lütfen işaretli alanları düzeltin.');
			} else {
				toastr.error(error.message || 'Bir hata oluştu');
			}
			submitBtn.disabled = false;
			submitIcon.classList.remove('animate-spin');
			submitText.textContent = 'Ürün/Hizmet Oluştur';
		}
	});

	

__q.calistir();
}

export function urunDetayKur(productId, productData) {
const __q = __kuyruk(); const __dcl = __q.ekle;

	const token = localStorage.getItem('token');
	
	
	function loadProduct() {
		try {
			const product = productData;

			
			document.getElementById('loading-state').classList.add('hidden');
			document.getElementById('product-content').classList.remove('hidden');

			
			document.getElementById('product-title').textContent = product.service_name;

			
			const statusBadge = document.getElementById('status-badge');
			const statusText = document.getElementById('status-text');
			if (product.is_active) {
				statusBadge.className = 'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200';
				statusText.textContent = 'Aktif';
			} else {
				statusBadge.className = 'inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-200';
				statusText.textContent = 'Pasif';
			}

			
			if (product.is_accredited) {
				document.getElementById('accreditation-badge').classList.remove('hidden');
			}

			
			document.getElementById('service-name').textContent = product.service_name || '-';
			document.getElementById('service-code').textContent = product.service_code || '-';
			document.getElementById('department-name').textContent = product.department?.name || '-';
			document.getElementById('control-period').textContent = `${product.control_period || 0} Ay`;

			
			if (product.description) {
				document.getElementById('description-container').classList.remove('hidden');
				document.getElementById('description').textContent = product.description;
			}

			
			if (product.documentations && product.documentations.length > 0) {
				document.getElementById('documentations-container').classList.remove('hidden');
				const docsList = document.getElementById('documentations-list');
				docsList.innerHTML = '';
				
				product.documentations.forEach(doc => {
					const badge = document.createElement('span');
					badge.className = 'inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200';
					badge.innerHTML = `
						<i class="material-icons text-sm mr-1" aria-hidden="true">description</i>
						${esc(doc.name)}
					`;
					docsList.appendChild(badge);
				});
			}

			
			document.getElementById('inspection-duration').textContent = `${product.inspection_duration || 0} Dakika`;

			
			if (product.has_multiple_points) {
				document.getElementById('multiple-points-container').classList.remove('hidden');
			}

			
			const price = parseFloat(product.price || 0);
			const taxRate = parseFloat(product.tax_rate || 0);
			const totalPrice = price + (price * taxRate / 100);

			document.getElementById('price').textContent = `${price.toFixed(2)} ₺`;
			document.getElementById('tax-rate').textContent = `%${taxRate.toFixed(2)}`;
			document.getElementById('total-price').textContent = `${totalPrice.toFixed(2)} ₺`;

			
			if (product.has_multiple_points) {
				document.getElementById('additional-point-price-container').classList.remove('hidden');
				document.getElementById('additional-point-price').textContent =
					product.additional_point_price != null
						? `${parseFloat(product.additional_point_price).toFixed(2)} ₺` : '—';
				
				document.getElementById('additional-point-duration').textContent =
					product.additional_point_duration != null
						? `${product.additional_point_duration} dk`
						: 'Baz süre kadar';
			}

			
			document.getElementById('created-at').textContent = formatDate(product.created_at);
			document.getElementById('updated-at').textContent = formatDate(product.updated_at);

		} catch (error) {
			console.error('Error loading product:', error);
			document.getElementById('loading-state').innerHTML = `
				<div class="text-center py-12">
					<i class="material-icons text-6xl text-red-500 dark:text-red-400 mb-4" aria-hidden="true">error</i>
					<p class="text-red-600 dark:text-red-400">Ürün/Hizmet yüklenirken hata oluştu</p>
				</div>
			`;
			toastr.error('Ürün/Hizmet yüklenirken hata oluştu');
		}
	}

	
	function formatDate(dateString) {
		if (!dateString) return '-';
		const date = new Date(dateString);
		return date.toLocaleString('tr-TR', {
			year: 'numeric',
			month: 'long',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	
	__dcl( () => {
		
		const successMsg = sessionStorage.getItem('products_success');
		if (successMsg) {
			toastr.success(successMsg);
			sessionStorage.removeItem('products_success');
		}

		loadProduct();
	});

__q.calistir();
}

export function urunDuzenleKur(productId, productData) {
const __q = __kuyruk(); const __dcl = __q.ekle;

	
	const AUTH_TOKEN = localStorage.getItem('token');
		

	
	function loadProduct() {
		try {
			const product = productData;

			
			document.getElementById('service-name').value = product.service_name || '';
			document.getElementById('service-code').value = product.service_code || '';
			document.getElementById('control-period').value = product.control_period || 12;
			document.getElementById('description').value = product.description || '';
			document.getElementById('inspection-duration').value = product.inspection_duration || 0;
			document.getElementById('is-accredited').checked = product.is_accredited || false;
			document.getElementById('price').value = product.price || 0;
			document.getElementById('tax-rate').value = product.tax_rate || 20;
			document.getElementById('has-multiple-points').checked = product.has_multiple_points || false;
			document.getElementById('additional-point-price').value = product.additional_point_price || '';
			
			document.getElementById('additional-point-duration').value = product.additional_point_duration ?? '';
			document.getElementById('is-active').checked = product.is_active !== false;

			
			if (product.has_multiple_points) {
				document.getElementById('additional-point-price-container').classList.remove('hidden');
			}

		} catch (error) {
			console.error('Load Error:', error);
			toastr.error('Veriler yüklenirken bir hata oluştu');
		}
	}

	
	document.getElementById('has-multiple-points').addEventListener('change', function() {
		const container = document.getElementById('additional-point-price-container');
		if (this.checked) container.classList.remove('hidden');
		else {
			container.classList.add('hidden');
			document.getElementById('additional-point-price').value = '';
			document.getElementById('additional-point-duration').value = '';
		}
	});

	
	document.getElementById('product-form').addEventListener('submit', async (e) => {
		e.preventDefault();
		
		const submitBtn = document.getElementById('submit-btn');
		const submitIcon = document.getElementById('submit-icon');
		const submitText = document.getElementById('submit-text');
		
		if (submitBtn.disabled) return;
		
		const formData = {
			department_id: document.getElementById('department-id').value,
			service_name: document.getElementById('service-name').value,
			service_code: document.getElementById('service-code').value || null,
			description: document.getElementById('description').value || null,
			control_period: parseInt(document.getElementById('control-period').value),
			is_accredited: document.getElementById('is-accredited').checked,
			inspection_duration: parseInt(document.getElementById('inspection-duration').value),
			price: parseFloat(document.getElementById('price').value) || 0,
			tax_rate: (v => Number.isFinite(v) ? v : 20)(parseFloat(document.getElementById('tax-rate').value)),
			has_multiple_points: document.getElementById('has-multiple-points').checked,
			additional_point_price: document.getElementById('has-multiple-points').checked ?
				parseFloat(document.getElementById('additional-point-price').value) : null,
			
			additional_point_duration: document.getElementById('has-multiple-points').checked
				? (document.getElementById('additional-point-duration').value !== ''
					? parseInt(document.getElementById('additional-point-duration').value, 10) : null)
				: null,
			is_active: document.getElementById('is-active').checked
		};

		submitBtn.disabled = true;
		submitIcon.textContent = 'refresh';
		submitIcon.classList.add('animate-spin');
		submitText.textContent = 'Güncelleniyor...';

		try {
			const response = await fetch(`/api/products/${productId}`, {
				method: 'PUT',
				headers: {
					'Content-Type': 'application/json',
					'Authorization': `Bearer ${AUTH_TOKEN}`,
					'Accept': 'application/json'
				},
				body: JSON.stringify(formData)
			});
			
			const result = await response.json();
			
			if (result.status === 'success') {
				document.getElementById('product-form')?.dispatchEvent(new CustomEvent('autosave:clear'));
				sessionStorage.setItem('products_success', 'Ürün/Hizmet başarıyla güncellendi');
				window.location.href = `/admin/products/${productId}`;
			} else {
				throw result;
			}
		} catch (error) {
			console.error('Update Error:', error);
			if (error.errors) {
				
				
				toastr.error('Lütfen işaretli alanları düzeltin.');
			} else {
				toastr.error(error.message || 'Güncelleme sırasında hata oluştu');
			}
			submitBtn.disabled = false;
			submitIcon.textContent = 'save';
			submitIcon.classList.remove('animate-spin');
			submitText.textContent = 'Değişiklikleri Kaydet';
		}
	});

	__dcl( loadProduct);

__q.calistir();
}

export function urunKopyaKur(productId, productData) {
const __q = __kuyruk(); const __dcl = __q.ekle;

	
	const AUTH_TOKEN = localStorage.getItem('token');
		
	
	function selectedDocIds() {
		const kap = document.getElementById('ds-select-documentation-ids');
		return kap && kap.__tagMs ? kap.__tagMs.getSelectedIds() : [];
	}

	
	function loadAndPrepareCopy() {
		try {
			const product = productData;

			
			document.getElementById('service-name').value = (product.service_name || '') + ' (Kopya)';
			document.getElementById('service-code').value = (product.service_code || '') + '-kopya';
			document.getElementById('control-period').value = product.control_period || 12;
			document.getElementById('description').value = product.description || '';
			document.getElementById('inspection-duration').value = product.inspection_duration || 0;
			document.getElementById('is-accredited').checked = product.is_accredited || false;
			document.getElementById('price').value = product.price || 0;
			document.getElementById('tax-rate').value = product.tax_rate || 20;
			document.getElementById('has-multiple-points').checked = product.has_multiple_points || false;
			document.getElementById('additional-point-price').value = product.additional_point_price || '';
			
			document.getElementById('additional-point-duration').value = product.additional_point_duration ?? '';
			document.getElementById('is-active').checked = product.is_active !== false;

			
			if (product.has_multiple_points) {
				document.getElementById('additional-point-price-container').classList.remove('hidden');
			}

		} catch (error) {
			console.error('Load Error:', error);
			toastr.error('Veriler yüklenirken bir hata oluştu');
		}
	}

	
	document.getElementById('has-multiple-points').addEventListener('change', function() {
		const container = document.getElementById('additional-point-price-container');
		if (this.checked) container.classList.remove('hidden');
		else {
			container.classList.add('hidden');
			document.getElementById('additional-point-price').value = '';
			document.getElementById('additional-point-duration').value = '';
		}
	});

	
	document.getElementById('product-form').addEventListener('submit', async (e) => {
		e.preventDefault();
		
		const submitBtn = e.target.querySelector('button[type="submit"]');
		if (submitBtn.disabled) return;
		
		const formData = {
			department_id: document.getElementById('department-id').value,
			service_name: document.getElementById('service-name').value,
			service_code: document.getElementById('service-code').value || null,
			documentation_ids: selectedDocIds(),
			description: document.getElementById('description').value || null,
			control_period: parseInt(document.getElementById('control-period').value),
			is_accredited: document.getElementById('is-accredited').checked,
			inspection_duration: parseInt(document.getElementById('inspection-duration').value),
			price: parseFloat(document.getElementById('price').value) || 0,
			tax_rate: (v => Number.isFinite(v) ? v : 20)(parseFloat(document.getElementById('tax-rate').value)),
			has_multiple_points: document.getElementById('has-multiple-points').checked,
			additional_point_price: document.getElementById('has-multiple-points').checked ?
				parseFloat(document.getElementById('additional-point-price').value) : null,
			
			additional_point_duration: document.getElementById('has-multiple-points').checked
				? (document.getElementById('additional-point-duration').value !== ''
					? parseInt(document.getElementById('additional-point-duration').value, 10) : null)
				: null,
			is_active: document.getElementById('is-active').checked
		};

		submitBtn.disabled = true;
		const originalHtml = submitBtn.innerHTML;
		submitBtn.innerHTML = '<span class="material-icons text-base mr-2 animate-spin" aria-hidden="true">refresh</span> Kaydediliyor...';

		try {
			const response = await fetch('/api/products', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'Authorization': `Bearer ${AUTH_TOKEN}`,
					'Accept': 'application/json'
				},
				body: JSON.stringify(formData)
			});
			
			const result = await response.json();
			
			if (result.status === 'success') {
				sessionStorage.setItem('products_success', 'Yeni ürün/hizmet başarıyla oluşturuldu');
				window.location.href = '/admin/products';
			} else {
				throw result;
			}
		} catch (error) {
			console.error('Save-As Error:', error);
			
			toastr.error(error.errors ? 'Lütfen işaretli alanları düzeltin.' : (error.message || 'Kayıt sırasında hata oluştu'));
			submitBtn.disabled = false;
			submitBtn.innerHTML = originalHtml;
		}
	});

	__dcl( loadAndPrepareCopy);

__q.calistir();
}

export function urunIthalKur() {
const __q = __kuyruk(); const __dcl = __q.ekle;

/* products-import.js */
(function(){"use strict";var $=function(id){return document.getElementById(id)},token=function(){return localStorage.getItem("token")||""};function bildir(tur,mesaj){window.toastr&&window.toastr[tur]&&window.toastr[tur](mesaj)}function satir(metin,sinif){var d=document.createElement("div");return d.textContent=metin,sinif&&(d.className=sinif),d}function sonucuCiz(veri,onizleme){var kutu=$("import-result");kutu.replaceChildren(),kutu.classList.remove("hidden"),kutu.appendChild(satir(onizleme?"ÖNİZLEME (veritabanına yazılmadı)":"İçe aktarma tamamlandı","font-semibold")),kutu.appendChild(satir("Toplam satır: "+veri.total_rows)),kutu.appendChild(satir((onizleme?"Eklenecek: ":"Eklenen: ")+veri.created)),kutu.appendChild(satir((onizleme?"Güncellenecek: ":"Güncellenen: ")+veri.updated)),kutu.appendChild(satir("Atlanan (zaten kayıtlı): "+veri.skipped)),kutu.appendChild(satir("Hatalı satır: "+veri.error_count)),veri.errors.forEach(function(e){kutu.appendChild(satir("Satır "+e.row+": "+e.message,"text-danger-700"))}),veri.skipped_rows.forEach(function(e){kutu.appendChild(satir("Satır "+e.row+": "+e.message,"text-text-muted"))})}async function gonder(onizleme){var dosya=$("import-file").files[0];if(!dosya){bildir("error","Önce bir dosya seçin.");return}var fd=new FormData;fd.append("file",dosya),fd.append("duplicate",$("import-duplicate").value),onizleme&&fd.append("dry_run","1");var dugmeler=[$("import-preview-btn"),$("import-run-btn")];dugmeler.forEach(function(b){b.disabled=!0});try{var yanit=await fetch("/api/products/import",{method:"POST",credentials:"same-origin",headers:{Authorization:"Bearer "+token(),Accept:"application/json","X-Loading-Blocking":"1"},body:fd}),json=await yanit.json().catch(function(){return{}});if(!yanit.ok||!json.success){var hata=json.message||json.errors&&json.errors.file&&json.errors.file[0]||(yanit.status===429?"Çok sık istek; biraz bekleyin.":"İçe aktarma başarısız.");bildir("error",hata);var kutu=$("import-result");kutu.replaceChildren(satir(hata,"text-danger-700")),kutu.classList.remove("hidden");return}sonucuCiz(json.data,onizleme),bildir("success",json.message)}catch{bildir("error","Yükleme hatası.")}finally{dugmeler.forEach(function(b){b.disabled=!1})}}__dcl(function(){$("import-run-btn")&&($("import-preview-btn").addEventListener("click",function(){gonder(!0)}),$("import-run-btn").addEventListener("click",function(){gonder(!1)}))})})();
__q.calistir();
}
