"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { saveSector, type SectorFormState } from "./actions";

type V = { name: string; slug: string; description: string; is_active: boolean };
const inp = "w-full px-3 py-2 border border-surface-200 rounded-md bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const lbl = "block text-sm font-medium text-text-secondary mb-1";
const h2 = "text-h3 font-semibold text-text-primary mb-4 flex items-center border-b border-surface-200 pb-3";
const btn = "inline-flex items-center justify-center gap-2 font-medium leading-none select-none transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 text-crm rounded";
const gray = `${btn} bg-surface-100 text-text-primary border border-surface-200 hover:bg-surface-200 hover:text-text-primary active:bg-surface-300 focus-visible:ring-brand-600 dark:bg-surface-50 dark:text-text-primary dark:border-surface-200 dark:hover:bg-surface-100 dark:hover:text-text-primary dark:active:bg-surface-200`;
const blue = `${btn} bg-brand-600 text-white border border-brand-700 hover:bg-brand-700 hover:text-white active:bg-brand-800 focus-visible:ring-brand-600 dark:bg-brand-600 dark:text-white dark:border-brand-500 dark:hover:bg-brand-700 dark:hover:text-white`;

/** Orijinal sektör oluşturma sayfasındaki ad → slug dönüşümü */
const toSlug = (s: string) => s.toLowerCase().trim().replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
  .replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-");

function Err({ m }: { m?: string }) {
  return m ? <p className="mt-1 text-sm text-red-600 dark:text-red-400">{m}</p> : null;
}

/** Orijinal #sector-form (Yeni Sektör Ekle / Sektör Düzenle) */
export function SectorForm({ id, init }: { id: number | null; init: V }) {
  const [st, action, pending] = useActionState<SectorFormState, FormData>(saveSector.bind(null, id), {});
  const [v, setV] = useState<V>(init);
  const manual = useRef(!!id);
  const form = useRef<HTMLFormElement>(null);
  const e = st.errors ?? {};
  // Sunucu hatasında değerleri koru ve ilk hatalı alana odaklan (orijinal [data-dz-hata] focus)
  useEffect(() => {
    if (!st.errors) return;
    if (st.values) { const sv = st.values; queueMicrotask(() => setV(sv)); }
    queueMicrotask(() => form.current?.querySelector<HTMLElement>("[data-dz-hata]")?.focus());
  }, [st]);
  const err = (k: keyof NonNullable<SectorFormState["errors"]>) => e[k] ? { "data-dz-hata": "", "aria-invalid": true as const, className: inp.replace("border-surface-200", "border-red-500") } : { className: `${inp} ` };

  return (
    <form id="sector-form" ref={form} action={action} noValidate>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface-0 shadow rounded-lg p-6">
          <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">business_center</span> Genel Bilgiler</h2>
          <div className="space-y-4">
            <div>
              <label htmlFor="name" className={lbl}>Sektör Adı <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span></label>
              <input autoComplete="off" type="text" id="name" name="name" required maxLength={255} placeholder="Örn: Teknoloji" value={v.name}
                onChange={(ev) => { const name = ev.target.value; setV((o) => ({ ...o, name, slug: manual.current ? o.slug : toSlug(name) })); }} {...err("name")} />
              <Err m={e.name} />
            </div>
            <div>
              <label htmlFor="slug" className={lbl}>Slug</label>
              <input autoComplete="off" type="text" id="slug" name="slug" maxLength={255} placeholder="teknoloji" value={v.slug}
                onChange={(ev) => { manual.current = ev.target.value.length > 0; setV((o) => ({ ...o, slug: ev.target.value })); }} {...err("slug")} />
              <Err m={e.slug} />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">URL içerisinde kullanılacak benzersiz değerdir.</p>
            </div>
            <div>
              <label htmlFor="description" className={lbl}>Açıklama</label>
              <textarea autoComplete="off" id="description" name="description" rows={6} maxLength={1000} placeholder="Sektör hakkında açıklama giriniz..." value={v.description}
                onChange={(ev) => setV((o) => ({ ...o, description: ev.target.value }))} {...err("description")} />
              <Err m={e.description} />
            </div>
          </div>
        </div>
        <div className="space-y-6">
          <div className="bg-surface-0 shadow rounded-lg p-6">
            <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">settings</span> Sektör Ayarları</h2>
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" id="is_active" name="is_active" value="1" className="sr-only peer" checked={v.is_active} onChange={(ev) => setV((o) => ({ ...o, is_active: ev.target.checked }))} />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600" />
                  </label>
                  <span className="text-sm font-medium text-text-secondary">Sektör aktif</span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Pasif sektörler sistem içerisinde kullanılmaz.</p>
              </div>
            </div>
          </div>
          <div className="bg-surface-0 shadow rounded-lg p-6">
            <h2 className={h2}><span className="material-icons text-xl mr-2" aria-hidden="true">info</span> Bilgilendirme</h2>
            <div className="text-sm text-text-secondary space-y-2">
              <p>Sektör adı zorunludur.</p>
              <p>Slug alanını boş bırakırsanız sektör adından otomatik olarak oluşturulur.</p>
              <p>Sektör daha sonra pasif hale getirilebilir.</p>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-3 bg-surface-0 border border-surface-200 shadow-sm rounded p-6">
        <Link href="/admin/sectors" className={gray}><span className="truncate">İptal</span></Link>
        <button type="submit" disabled={pending} className={blue}>
          {pending ? <span aria-hidden="true" className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin opacity-70" /> : <span aria-hidden="true" className="material-icons text-lg leading-none">save</span>}
          <span className={pending ? "truncate opacity-60" : "truncate"}>Kaydet</span>
        </button>
      </div>
    </form>
  );
}
