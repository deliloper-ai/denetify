/* eslint-disable */
// @ts-nocheck
/* Orijinal isg-katip/settings sayfa betiği birebir (DOMContentLoaded gövdesi); yalnızca token denetimi çıkarıldı. */
export function isgAyarKur() {
	const token = ''; // bizde oturum çerezle; orijinaldeki localStorage token denetimi gerekmiyor

	let matches = [], changes = {};
	
	let sharedDepartments = {};

	async function loadSettings() {
		try {
			const res = await fetch('/api/isg-katip/settings', {
				headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/json' }
			});
			const r = await res.json();
			if (!r.success) { toastr.error('Veriler yüklenemedi'); return; }
			matches = r.data.matches;
			(r.data.departments || []).forEach(d => { sharedDepartments[d.id] = d; });

			document.getElementById('loading-state').classList.add('hidden');
			document.getElementById('settings-content').classList.remove('hidden');

			if (!matches.length) {
				document.getElementById('empty-state').classList.remove('hidden');
				document.getElementById('equipment-list').classList.add('hidden');
				return;
			}
			renderCards();
		} catch(e) { console.error(e); toastr.error('Bağlantı hatası'); }
	}

	function renderCards() {
		const list = document.getElementById('equipment-list');
		list.innerHTML = matches.map(m => {
			const count = (m.department_ids || []).length;
			return `<div class="eq-card" id="card-${m.id}">
				<div class="flex items-center gap-3 mb-3">
					<div class="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
						<span class="material-icons text-blue-600 dark:text-blue-400 text-lg" aria-hidden="true">precision_manufacturing</span>
					</div>
					<div class="min-w-0">
						<h3 class="text-sm font-semibold text-gray-900 dark:text-white truncate">${esc(m.equipment_name)}</h3>
						<p class="text-xs text-gray-500 dark:text-gray-400" id="subtitle-${m.id}">${count ? count + ' departman eşleştirildi' : 'Henüz eşleştirme yapılmadı'}</p>
					</div>
				</div>
				<div class="relative" id="ms-container-${m.id}"></div>
			</div>`;
		}).join('');

		matches.forEach(m => initDeptMultiSelect(m));
	}

	function initDeptMultiSelect(match) {
		const container = document.getElementById('ms-container-' + match.id);
		
		const selected = [];
		let isOpen = false, searchTimeout = null, cachedDepts = {};

		const wrap = document.createElement('div');
		wrap.className = 'dept-ms-wrap';
		
		
		wrap.setAttribute('data-field', 'department_ids');

		const chevron = document.createElement('span');
		chevron.className = 'material-icons dept-ms-chevron';
		chevron.textContent = 'expand_more';
		wrap.appendChild(chevron);

		const input = document.createElement('input');
		input.type = 'text';
		input.className = 'dept-ms-input';
		input.placeholder = 'Departman ara...';
		input.setAttribute('autocomplete', 'off');
		wrap.appendChild(input);

		const dropdown = document.createElement('div');
		dropdown.className = 'dept-ms-dropdown';

		container.appendChild(wrap);
		container.appendChild(dropdown);

		function loadInitialSelected() {
			const ids = match.department_ids || [];
			if (!ids.length) return;
			ids.forEach(id => {
				const d = sharedDepartments[id];
				if (d) {
					selected.push({ id: d.id, name: d.name });
					cachedDepts[d.id] = d;
				}
			});
			renderTags();
		}

		function searchDepts(query) {
			const q = (query || '').toLocaleLowerCase('tr-TR');
			
			let depts = Object.values(sharedDepartments);
			if (q) {
				depts = depts.filter(d =>
					(d.name || '').toLocaleLowerCase('tr-TR').includes(q) ||
					(d.code || '').toLocaleLowerCase('tr-TR').includes(q)
				);
			}
			const limit = query ? 15 : 5;
			depts = depts.slice(0, limit);
			depts.forEach(d => { cachedDepts[d.id] = d; });
			renderDropdown(depts);
			showDropdown();
		}

		function renderDropdown(depts) {
			if (!depts.length) {
				dropdown.innerHTML = '<div class="dept-ms-empty">Sonuç bulunamadı</div>';
				return;
			}
			dropdown.innerHTML = depts.map(d => {
				const isSel = selected.some(s => s.id === d.id);
				return `<div class="dept-ms-opt ${isSel ? 'is-selected' : ''}" data-id="${d.id}" data-name="${esc(d.name)}">
					<div class="dept-ms-opt-avatar">${d.name.charAt(0).toUpperCase()}</div>
					<div class="min-w-0">
						<div class="text-sm font-medium truncate">${esc(d.name)}</div>
						${d.code ? '<div class="text-[10px] text-gray-400 dark:text-gray-400 font-mono">' + esc(d.code) + '</div>' : ''}
					</div>
					<span class="dept-ms-opt-check"></span>
				</div>`;
			}).join('');
		}

		function renderTags() {
			wrap.querySelectorAll('.dept-tag').forEach(t => t.remove());
			selected.forEach(s => {
				const tag = document.createElement('span');
				tag.className = 'dept-tag';
				tag.dataset.id = s.id;
				
				
				tag.innerHTML = esc(s.name) + '<button type="button" class="dept-tag-x" data-id="' + Number(s.id) + '">&times;</button>';
				wrap.insertBefore(tag, input);
			});
			input.placeholder = selected.length ? '' : 'Departman ara...';
			updateSubtitle(match.id, selected.length);
		}

		function toggleItem(id, name) {
			const idx = selected.findIndex(s => s.id === id);
			if (idx > -1) selected.splice(idx, 1);
			else selected.push({ id, name });
			renderTags();
			trackChange(match.id, selected.map(s => s.id));
			dropdown.querySelectorAll('.dept-ms-opt').forEach(opt => {
				const oid = parseInt(opt.dataset.id);
				opt.classList.toggle('is-selected', selected.some(s => s.id === oid));
			});
		}

		function showDropdown() { dropdown.style.display = 'block'; isOpen = true; }
		function hideDropdown() { dropdown.style.display = 'none'; isOpen = false; input.value = ''; }

		wrap.addEventListener('click', function(e) {
			if (e.target.classList.contains('dept-tag-x')) {
				const id = parseInt(e.target.dataset.id);
				const s = selected.find(x => x.id === id);
				if (s) toggleItem(s.id, s.name);
				return;
			}
			input.focus();
			if (!isOpen) searchDepts('');
		});

		dropdown.addEventListener('mousedown', function(e) {
			e.preventDefault();
			const opt = e.target.closest('.dept-ms-opt');
			if (opt) toggleItem(parseInt(opt.dataset.id), opt.dataset.name);
		});

		input.addEventListener('input', function() {
			clearTimeout(searchTimeout);
			const q = this.value.trim();
			searchTimeout = setTimeout(() => searchDepts(q), 300);
		});

		input.addEventListener('focus', function() {
			if (!isOpen) searchDepts(this.value.trim());
		});

		input.addEventListener('keydown', function(e) {
			if (e.key === 'Escape') hideDropdown();
			if (e.key === 'Backspace' && !input.value && selected.length) {
				const last = selected[selected.length - 1];
				toggleItem(last.id, last.name);
			}
		});

		document.addEventListener('mousedown', function(e) {
			if (!container.contains(e.target)) hideDropdown();
		});

		loadInitialSelected();
	}

	function updateSubtitle(id, count) {
		const el = document.getElementById('subtitle-' + id);
		if (el) el.textContent = count ? count + ' departman eşleştirildi' : 'Henüz eşleştirme yapılmadı';
	}

	function trackChange(matchId, selectedIds) {
		const original = (matches.find(m => m.id === matchId).department_ids || []).slice().sort().join(',');
		const current = selectedIds.slice().sort().join(',');
		const card = document.getElementById('card-' + matchId);

		if (original !== current) {
			changes[matchId] = [...selectedIds];
			card.classList.add('has-changes');
		} else {
			delete changes[matchId];
			card.classList.remove('has-changes');
		}
		updateSaveSection();
	}

	function updateSaveSection() {
		const count = Object.keys(changes).length;
		document.getElementById('changed-count').textContent = count;
		const section = document.getElementById('save-section');
		if (count > 0) section.classList.remove('hidden');
		else section.classList.add('hidden');
	}

	window.saveSettings = async function() {
		const btn = document.getElementById('save-btn');
		btn.disabled = true;
		btn.innerHTML = '<span class="material-icons text-[18px] animate-spin" aria-hidden="true">sync</span> Kaydediliyor...';

		const payload = Object.entries(changes).map(([id, deptIds]) => ({
			id: parseInt(id), department_ids: deptIds
		}));

		const icerik = document.getElementById('settings-content');
		if (window.duzlemFormHata && icerik) window.duzlemFormHata.temizle(icerik);

		try {
			const res = await fetch('/api/isg-katip/settings', {
				method: 'PUT',
				
				
				headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-No-Form-Errors': '1' },
				body: JSON.stringify({ matches: payload })
			});
			const r = await res.json();
			if (r.success) {
				toastr.success(r.message);
				payload.forEach(p => {
					const m = matches.find(x => x.id === p.id);
					if (m) m.department_ids = p.department_ids;
				});
				changes = {};
				document.querySelectorAll('.eq-card.has-changes').forEach(c => c.classList.remove('has-changes'));
				updateSaveSection();
			} else if (r.errors && typeof r.errors === 'object' && window.duzlemFormHata && icerik) {
				
				const kartHatalari = new Map();
				const genelHatalar = {};
				Object.entries(r.errors).forEach(([anahtar, mesajlar]) => {
					const es = /^matches\.(\d+)(?:\.|$)/.exec(anahtar);
					const gonderilen = es ? payload[Number(es[1])] : null;
					const kart = gonderilen ? document.getElementById('card-' + gonderilen.id) : null;
					if (kart) kartHatalari.set(kart, (kartHatalari.get(kart) || []).concat(mesajlar));
					else genelHatalar[anahtar] = mesajlar;
				});
				kartHatalari.forEach((mesajlar, kart) => window.duzlemFormHata.goster(kart, { department_ids: mesajlar }, { toast: false }));
				if (Object.keys(genelHatalar).length) window.duzlemFormHata.goster(icerik, genelHatalar, { toast: false });
				toastr.error('Lütfen işaretli alanları düzeltin.');
			} else {
				toastr.error(r.message || 'Hata oluştu');
			}
		} catch(e) { toastr.error('Bağlantı hatası'); }

		btn.disabled = false;
		btn.innerHTML = '<span class="material-icons text-[18px]" aria-hidden="true">save</span> Değişiklikleri Kaydet';
	};

	loadSettings();
}
