/* eslint-disable */
// @ts-nocheck
/* Orijinal isg-katip/edit sayfa betiği birebir; Blade'in gömdüğü contract ve Y-m-d tarihleri parametre. */
export function isgDuzenleKur(contract, baslangic, bitis) {

(function() {
    const token = ''; // bizde oturum çerezle

    
    contract.start_date = baslangic;
    contract.end_date = bitis;
    const form = document.getElementById('editForm');

    function fillForm() {
        form.querySelector('[name="contract_id"]').value = contract.contract_id || '';
        form.querySelector('[name="status"]').value = contract.status || 'devam_eden';
        form.querySelector('[name="company_title"]').value = contract.company_title || '';
        form.querySelector('[name="company_sgk_number"]').value = contract.company_sgk_number || '';
        form.querySelector('[name="city"]').value = contract.city || '';
        form.querySelector('[name="worker_count"]').value = contract.worker_count ?? '';
        form.querySelector('[name="danger_class"]').value = contract.danger_class || '';
        form.querySelector('[name="nace_code"]').value = contract.nace_code || '';
        form.querySelector('[name="personnel_name"]').value = contract.personnel_name || '';
        form.querySelector('[name="personnel_tc"]').value = contract.personnel_tc || '';
        form.querySelector('[name="notes"]').value = contract.notes || '';

        
        const startInput = form.querySelector('[name="start_date"]');
        const endInput = form.querySelector('[name="end_date"]');

        function setFlatpickrDate(input, dateStr) {
            if (!dateStr) return;
            const val = dateStr.substring(0, 10);
            if (input._flatpickr) {
                input._flatpickr.setDate(val, true);
            } else {
                
                const check = setInterval(() => {
                    if (input._flatpickr) {
                        input._flatpickr.setDate(val, true);
                        clearInterval(check);
                    }
                }, 50);
                setTimeout(() => clearInterval(check), 2000);
            }
        }

        setFlatpickrDate(startInput, contract.start_date);
        setFlatpickrDate(endInput, contract.end_date);

        const compCheck = form.querySelector('[name="company_approved"]');
        const persCheck = form.querySelector('[name="personnel_approved"]');
        compCheck.checked = !!contract.company_approved;
        persCheck.checked = !!contract.personnel_approved;
        updateApprovalLabel(compCheck, 'companyApprovalLabel', 'companyToggle');
        updateApprovalLabel(persCheck, 'personnelApprovalLabel', 'personnelToggle');
    }

    function updateApprovalLabel(checkbox, labelId, toggleId) {
        const label = document.getElementById(labelId);
        const toggle = document.getElementById(toggleId);
        const knob = toggle.querySelector('.toggle-knob');
        if (checkbox.checked) {
            label.textContent = 'Onaylandı';
            toggle.style.backgroundColor = '#3b82f6';
            knob.style.transform = 'translateX(100%)';
        } else {
            label.textContent = 'Onay Bekleniyor';
            toggle.style.backgroundColor = '';
            knob.style.transform = 'translateX(0)';
        }
    }

    form.querySelector('[name="company_approved"]').addEventListener('change', function() {
        updateApprovalLabel(this, 'companyApprovalLabel', 'companyToggle');
    });
    form.querySelector('[name="personnel_approved"]').addEventListener('change', function() {
        updateApprovalLabel(this, 'personnelApprovalLabel', 'personnelToggle');
    });

    fillForm();

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        const btn = document.getElementById('submitBtn');
        btn.disabled = true;
        btn.innerHTML = '<span class="material-icons text-base mr-2 animate-spin" aria-hidden="true">refresh</span>Kaydediliyor...';

        const data = {
            company_title: form.querySelector('[name="company_title"]').value || null,
            company_sgk_number: form.querySelector('[name="company_sgk_number"]').value || null,
            city: form.querySelector('[name="city"]').value || null,
            worker_count: form.querySelector('[name="worker_count"]').value === '' ? null : Number(form.querySelector('[name="worker_count"]').value),
            danger_class: form.querySelector('[name="danger_class"]').value || null,
            nace_code: form.querySelector('[name="nace_code"]').value || null,
            personnel_name: form.querySelector('[name="personnel_name"]').value || null,
            personnel_tc: form.querySelector('[name="personnel_tc"]').value || null,
            start_date: form.querySelector('[name="start_date"]').value || null,
            end_date: form.querySelector('[name="end_date"]').value || null,
            status: form.querySelector('[name="status"]').value,
            company_approved: form.querySelector('[name="company_approved"]').checked,
            personnel_approved: form.querySelector('[name="personnel_approved"]').checked,
            notes: form.querySelector('[name="notes"]').value || null,
        };

        try {
            const res = await fetch(`/api/isg-katip/${contract.id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await res.json();

            if (res.ok && result.success) {
                
                sessionStorage.setItem('dz_bekleyen_toast', 'Sözleşme güncellendi');
                window.location.href = '/admin/isg-katip/' + contract.id;
            } else {
                if (result.errors) {
                    
                    
                    toastr.error('Lütfen işaretli alanları düzeltin.');
                } else {
                    toastr.error(result.message || 'Bir hata oluştu');
                }
            }
        } catch (err) {
            console.error(err);
            toastr.error('Bağlantı hatası');
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<span class="material-icons text-base mr-2" aria-hidden="true">save</span>Kaydet';
        }
    });
})();
}
