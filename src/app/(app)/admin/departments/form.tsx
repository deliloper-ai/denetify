"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { taslakSil } from "@/components/shell/form-autosave";
import { TagMultiSelect, type TagItem } from "@/components/ui/tag-ms";
import { departmentUserSearch, saveDepartmentJson } from "./actions";

export type DeptFormData = { id: number; name: string; code: string | null; description: string | null; is_active: boolean; manager: TagItem | null; backup_manager: TagItem | null };
const inp = "w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";

/** Orijinal departments/create + edit formu (#department-form) */
export function DepartmentForm({ dept }: { dept?: DeptFormData }) {
  const edit = !!dept;
  const [name, setName] = useState(dept?.name ?? "");
  const [code, setCode] = useState(dept?.code ?? "");
  const [description, setDescription] = useState(dept?.description ?? "");
  const [active, setActive] = useState(dept ? dept.is_active : true);
  const [manager, setManager] = useState<TagItem[]>(dept?.manager ? [dept.manager] : []);
  const [backup, setBackup] = useState<TagItem[]>(dept?.backup_manager ? [dept.backup_manager] : []);
  const [busy, setBusy] = useState(false);
  const [nameErr, setNameErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const x = { name: name.trim(), code: code.trim() || null, description: description.trim() || null, manager_id: Number(manager[0]?.id) || null, backup_manager_id: Number(backup[0]?.id) || null, is_active: active };
    if (!x.name) { toast.error("Lütfen departman adını giriniz"); setNameErr("Lütfen departman adını giriniz."); return; }
    setBusy(true);
    try {
      const r = await saveDepartmentJson(dept?.id ?? null, x);
      if (r.status === "success") {
        taslakSil(document.getElementById("department-form") as HTMLFormElement | null);
        sessionStorage.setItem("dept_success", edit ? "Departman başarıyla güncellendi" : "Departman başarıyla oluşturuldu");
        window.location.href = "/admin/departments";
        return;
      }
      throw r;
    } catch (err) {
      toast.error((err as { message?: string })?.message || (edit ? "Güncelleme sırasında bir hata oluştu" : "Kayıt sırasında bir hata oluştu"));
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="bg-surface-0 border border-surface-200 shadow-sm rounded overflow-hidden">
        <form id="department-form" data-autosave={dept ? `department-edit-${dept.id}` : "department-create"} noValidate onSubmit={submit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-text-secondary mb-1">Departman Adı <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span></label>
              <input autoComplete="off" type="text" id="name" name="name" required value={name} onChange={(e) => { setName(e.target.value); setNameErr(""); }} aria-invalid={nameErr ? true : undefined}
                className={`${inp}${nameErr ? " border-red-500" : ""}`} placeholder="Örn: Mekanik Muayene" />
              {nameErr && <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">{nameErr}</p>}
            </div>
            <div>
              <label htmlFor="code" className="block text-sm font-medium text-text-secondary mb-1">Departman Kodu</label>
              <input autoComplete="off" type="text" id="code" name="code" value={code} onChange={(e) => setCode(e.target.value)} className={`${inp} font-mono`} placeholder="Örn: MEK-001" />
            </div>
          </div>
          <div className="mt-6">
            <label htmlFor="description" className="block text-sm font-medium text-text-secondary mb-1">Açıklama</label>
            <textarea autoComplete="off" id="description" name="description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={inp} placeholder="Departman hakkında kısa bilgi..." />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            <div className="flex flex-col gap-1.5 w-full" data-field-wrapper="">
              <label id="ds-select-manager-id-label" htmlFor="ds-select-manager-id-input" className="text-caption font-medium text-text-secondary leading-none">Departman Sorumlusu</label>
              <TagMultiSelect value={manager} onChange={setManager} multiple={false} fetcher={departmentUserSearch} placeholder="Personel ara..." subField="email" labelledBy="ds-select-manager-id-label" dataField="manager_id" inputId="ds-select-manager-id-input" />
            </div>
            <div className="flex flex-col gap-1.5 w-full" data-field-wrapper="">
              <label id="ds-select-backup-manager-id-label" htmlFor="ds-select-backup-manager-id-input" className="text-caption font-medium text-text-secondary leading-none">Yedek Sorumlu</label>
              <TagMultiSelect value={backup} onChange={setBackup} multiple={false} fetcher={departmentUserSearch} placeholder="Personel ara..." subField="email" labelledBy="ds-select-backup-manager-id-label" dataField="backup_manager_id" inputId="ds-select-backup-manager-id-input" />
            </div>
          </div>
          <div className="mt-6">
            <label className="flex items-center cursor-pointer">
              <input type="checkbox" id="is-active" name="is_active" checked={active} onChange={(e) => setActive(e.target.checked)} className="rounded border-gray-300 dark:border-gray-600 text-brand-600 dark:text-brand-400 focus:ring-brand-600 cursor-pointer" />
              <span className="ml-2 text-sm text-text-secondary font-medium">Bu departman aktif olarak kullanılsın</span>
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-surface-200">
            <Link href="/admin/departments" className="px-4 py-2 text-sm font-medium text-text-secondary bg-surface-100 hover:bg-surface-200 rounded-md transition-colors">İptal</Link>
            <button type="submit" id="submit-btn" disabled={busy} className="px-4 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-md flex items-center transition-colors">
              <span className={`material-icons text-base mr-2${busy ? " animate-spin" : ""}`} aria-hidden="true" id="submit-icon">{busy ? "refresh" : "save"}</span>
              <span id="submit-text">{busy ? (edit ? "Güncelleniyor..." : "Kaydediliyor...") : edit ? "Değişiklikleri Kaydet" : "Departmanı Kaydet"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
