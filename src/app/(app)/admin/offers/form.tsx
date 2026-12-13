"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ActionForm } from "@/components/ui/form";
import { ComboSearch } from "@/components/ui/combo-search";
import { DateInput } from "@/components/ui/flatpickr";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { calcOffer, lineTotal } from "@/lib/offer-calc";
import { cn, formatMoney, localDate } from "@/lib/utils";
import { companyContext, saveOffer } from "./actions";
import { saveBranch } from "../companies/actions";

type Opt = { value: number; label: string; sub?: string | null };
export type ProductOpt = {
  id: number; name: string; price: number; extraPointPrice: number; taxRate: number; isAccredited: boolean;
  controlPeriodMonths: number | null; hasMultiplePoints: boolean; code?: string | null; department?: string | null;
};
export type Item = {
  key: string; productId: number | null; name: string; isAccredited: boolean; periodMonths: number | null;
  quantity: number; extraPoints: number; unitPrice: number; extraPointPrice: number; taxRate: number;
};
export type OfferInit = {
  id: number; companyId: number; branchId: number | null; contactUserId: number | null; offerDate: string; validUntil: string;
  templateId: number | null; discountType: "percent" | "amount"; discountValue: number; transportCost: number; showVat: boolean; notes: string | null; items: Item[];
};
type Ctx = Awaited<ReturnType<typeof companyContext>>;
type Draft = { companyId: number | null; contactUserId: string; branchId: string; offerDate: string; validUntil: string; templateId: string;
  items: Item[]; discountType: "percent" | "amount"; discountValue: number; transportCost: number; showVat: boolean; notes: string };

const newKey = () => Math.random().toString(36).slice(2);
const num = (v: string) => { const n = Number(v.replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const inp = "w-full px-3 py-2 border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
const lbl = "block text-sm font-medium text-text-secondary";
const NEWLINK = "inline-flex items-center gap-1 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 transition-colors";
const DATE = "w-full px-3 py-2 border border-surface-200 rounded-lg focus:ring-2 focus:ring-brand-600 bg-surface-0 text-text-primary";
const Req = () => <><span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only"> (zorunlu)</span></>;
const th = "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-text-secondary";
const noop = () => () => {};

export function OfferForm({ init, saveAs, companies, products, templates, defaultTemplate, initialCtx, presetCompany }: {
  init?: OfferInit; saveAs?: boolean; companies: Opt[]; products: ProductOpt[]; templates: Opt[]; defaultTemplate?: number; initialCtx?: Ctx; presetCompany?: number;
}) {
  const draftKey = `offer-draft-${init?.id ?? "new"}${saveAs ? "-copy" : ""}`;
  const [companyId, setCompanyId] = useState<number | null>(init?.companyId ?? presetCompany ?? null);
  const [ctx, setCtx] = useState<Ctx>(initialCtx ?? null);
  const [, startTransition] = useTransition();
  const [contactUserId, setContact] = useState(init?.contactUserId ? String(init.contactUserId) : "");
  const [branchId, setBranch] = useState(init?.branchId ? String(init.branchId) : "");
  const [offerDate, setOfferDate] = useState(saveAs ? localDate() : init?.offerDate ?? localDate());
  const [validUntil, setValidUntil] = useState(init?.validUntil ?? localDate(new Date(), 30));
  const [templateId, setTemplate] = useState(String(init?.templateId ?? defaultTemplate ?? ""));
  const [items, setItems] = useState<Item[]>(init?.items ?? []);
  const [discountType, setDiscountType] = useState<"percent" | "amount">(init?.discountType ?? "percent");
  const [discountValue, setDiscountValue] = useState(init?.discountValue ?? 0);
  const [transportCost, setTransportCost] = useState(init?.transportCost ?? 0);
  const [showVat, setShowVat] = useState(init?.showVat ?? true);
  const [notes, setNotes] = useState(init?.notes ?? "");
  const [rev, setRev] = useState(0); // select'leri yeniden kurmak için
  const [picker, setPicker] = useState(false);
  const [priceEdit, setPriceEdit] = useState<Item | null>(null);
  const [branchModal, setBranchModal] = useState(false);
  const [touched, setTouched] = useState(false);
  const [draftDone, setDraftDone] = useState(false);

  // Kaydedilmemiş taslak: tarayıcıda saklanır, sayfa açılınca geri yükleme sorulur
  const savedDraft = useSyncExternalStore(noop, () => localStorage.getItem(draftKey), () => null);
  const askDraft = !!savedDraft && !draftDone && !touched;
  const draft: Draft = { companyId, contactUserId, branchId, offerDate, validUntil, templateId, items, discountType, discountValue, transportCost, showVat, notes };
  const draftJson = JSON.stringify(draft);
  useEffect(() => { if (touched) localStorage.setItem(draftKey, draftJson); }, [touched, draftKey, draftJson]);
  const restore = () => {
    const d = JSON.parse(savedDraft!) as Draft;
    setCompanyId(d.companyId); setContact(d.contactUserId); setBranch(d.branchId); setOfferDate(d.offerDate); setValidUntil(d.validUntil);
    setTemplate(d.templateId); setItems(d.items); setDiscountType(d.discountType); setDiscountValue(d.discountValue);
    setTransportCost(d.transportCost); setShowVat(d.showVat); setNotes(d.notes); setRev((r) => r + 1); setDraftDone(true); setTouched(true);
    if (d.companyId) loadCtx(d.companyId, false);
  };
  const discard = () => { localStorage.removeItem(draftKey); setDraftDone(true); };

  const loadCtx = (id: number, applyDiscount: boolean) => startTransition(async () => {
    const c = await companyContext(id);
    setCtx(c); setRev((r) => r + 1);
    // orijinal: firmanın tek yetkilisi varsa otomatik seçilir
    if (applyDiscount && c?.contacts.length === 1) setContact(String(c.contacts[0].value));
    if (applyDiscount && !init && c?.discountRate) { setDiscountType("percent"); setDiscountValue(Number(c.discountRate)); }
  });
  useEffect(() => { if (presetCompany && !initialCtx) loadCtx(presetCompany, true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pickCompany = (v: string) => {
    const id = Number(v) || null;
    setCompanyId(id); setContact(""); setBranch(""); setCtx(null); setTouched(true);
    if (id) loadCtx(id, true);
  };

  const totals = useMemo(() => calcOffer({ items, discountType, discountValue, transportCost }), [items, discountType, discountValue, transportCost]);
  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setTouched(true); };
  const upd = (key: string, patch: Partial<Item>) => { setItems((x) => x.map((i) => (i.key === key ? { ...i, ...patch } : i))); setTouched(true); };
  // orijinal addProductAsItem / removeProductFromItems: aynı ürün tekrar eklenirse adet artar
  const addProduct = (p: ProductOpt) => {
    setItems((x) => x.some((i) => i.productId === p.id) ? x.map((i) => (i.productId === p.id ? { ...i, quantity: i.quantity + 1 } : i))
      : [...x, { key: newKey(), productId: p.id, name: p.name, isAccredited: p.isAccredited, periodMonths: p.controlPeriodMonths,
        quantity: 1, extraPoints: 0, unitPrice: p.price, extraPointPrice: p.hasMultiplePoints ? p.extraPointPrice : 0, taxRate: p.taxRate }]);
    setTouched(true); toast.success("Yeni ürün eklendi", { duration: 1000 });
  };
  const removeProduct = (p: ProductOpt) => {
    const it = items.find((i) => i.productId === p.id);
    if (!it) return;
    if (it.quantity > 1) { setItems((x) => x.map((i) => (i.productId === p.id ? { ...i, quantity: i.quantity - 1 } : i))); toast.info(`${it.name || "Ürün"} miktarı azaltıldı (${it.quantity - 1})`, { duration: 1000 }); }
    else { setItems((x) => x.filter((i) => i.productId !== p.id)); toast.info(`${it.name || "Ürün"} kaldırıldı`, { duration: 1000 }); }
    setTouched(true);
  };
  // orijinal refreshAllPrices: yalnız ürün bağlantılı kalemler; birim ve ek nokta fiyatı güncellenir
  const syncPrices = () => {
    const linked = items.filter((i) => i.productId);
    if (!linked.length) { toast.warning("Güncellenecek ürün bulunamadı. Sadece ürün bağlantılı kalemler güncellenebilir."); return; }
    toast.info("Fiyatlar güncelleniyor...", { duration: 1000 });
    let n = 0;
    setItems((x) => x.map((i) => { const p = i.productId ? productById.get(i.productId) : undefined;
      if (!p) return i; n++; return { ...i, unitPrice: p.price, extraPointPrice: p.extraPointPrice }; }));
    setTouched(true);
    setTimeout(() => toast.success(`${n || linked.length} ürünün fiyatı güncellendi!`), 0);
  };
  const rates = [...new Set(items.map((i) => i.taxRate))];
  const vat = totals.vatBreakdown.reduce((a, x) => a + x.amount, 0);
  const editing = init && !saveAs;

  return (
    <div onSubmitCapture={() => localStorage.removeItem(draftKey)}>
      <ActionForm action={saveOffer.bind(null, init?.id ?? null, !!saveAs)} className="mt-6 space-y-6">
        {(s) => (<>
          <input type="hidden" name="items" value={JSON.stringify(items.map(({ key: _k, ...i }) => { void _k; return i; }))} />
          <input type="hidden" name="discountType" value={discountType} />
          <input type="hidden" name="companyId" value={companyId ?? ""} />
          <input type="hidden" name="offerDate" value={offerDate} />
          <input type="hidden" name="validUntil" value={validUntil} />

          <div className="rounded-lg bg-surface-0 p-6 shadow">
            <h2 className="mb-4 flex items-center text-lg font-semibold text-text-primary"><i className="material-icons mr-2">business</i> Müşteri ve Yetkili Bilgileri</h2>
            <div className="space-y-4">
              <div className="relative custom-select-wrapper">
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="company-search" className={lbl}> Firma <Req /> </label>
                  <Link href="/admin/companies/create" target="_blank" rel="noopener" className={NEWLINK}><span className="material-icons text-[16px]" aria-hidden="true">open_in_new</span> Yeni Firma </Link>
                </div>
                <ComboSearch key={`co${rev}`} id="company" variant="company" required options={companies} value={companyId ? String(companyId) : ""} onChange={pickCompany} placeholder="Firma ara..." ariaLabel="Firma" invalid={!!s.fieldErrors?.companyId} />
                {s.fieldErrors?.companyId && <p className="mt-1 text-sm text-red-600">{s.fieldErrors.companyId[0]}</p>}
              </div>
              {companyId && (<>
                <div className="relative custom-select-wrapper">
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="official-search" className={lbl}> Firma Yetkilisi <Req /> </label>
                    <Link href={`/admin/companies-users/create?company_id=${companyId}`} target="_blank" rel="noopener" id="yeni-yetkili-link" className={NEWLINK}><span className="material-icons text-[16px]" aria-hidden="true">open_in_new</span> Yeni Yetkili </Link>
                  </div>
                  <ComboSearch key={`ct${rev}`} id="official" name="contactUserId" options={(ctx?.contacts ?? []).map((c) => ({ value: c.value, label: c.label, sub: c.email }))} value={contactUserId} onChange={change(setContact)} placeholder="Yetkili ara..." ariaLabel="Firma Yetkilisi" invalid={!!s.fieldErrors?.contactUserId} />
                  {s.fieldErrors?.contactUserId && <p className="mt-1 text-sm text-red-600">{s.fieldErrors.contactUserId[0]}</p>}
                </div>
                <div className="relative custom-select-wrapper">
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="branch-search" className={lbl}> Şube </label>
                    <button type="button" id="hizli-sube-btn" onClick={() => setBranchModal(true)} className={NEWLINK}><span className="material-icons text-[16px]" aria-hidden="true">add_circle_outline</span> Yeni Şube </button>
                  </div>
                  <ComboSearch key={`br${rev}`} id="branch" name="branchId" options={ctx?.branches ?? []} value={branchId} onChange={change(setBranch)} placeholder="Şube ara..." ariaLabel="Şube" />
                </div>
              </>)}
            </div>
          </div>

          <div className="rounded-lg bg-surface-0 p-6 shadow">
            <h2 className="mb-4 flex items-center text-lg font-semibold text-text-primary"><i className="material-icons mr-2">description</i> Teklif Bilgileri</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div><label htmlFor="offer_date" className={cn(lbl, "mb-2")}> Teklif Tarihi <Req /> </label><DateInput required className={DATE} ariaLabel="Teklif Tarihi (zorunlu)" value={offerDate} onChange={change(setOfferDate)} /></div>
              <div><label htmlFor="valid_until" className={cn(lbl, "mb-2")}> Geçerlilik Süresi <Req /> </label><DateInput required className={cn(DATE, s.fieldErrors?.validUntil && "border-danger")} ariaLabel="Geçerlilik Süresi (zorunlu)" value={validUntil} onChange={change(setValidUntil)} />
                {s.fieldErrors?.validUntil && <p className="mt-1 text-sm text-red-600">{s.fieldErrors.validUntil[0]}</p>}</div>
              <div><label htmlFor="offer_template_id" className={cn(lbl, "mb-2")}> Teklif Taslağı <Req /> </label>
                <select id="offer_template_id" name="templateId" required value={templateId} onChange={(e) => change(setTemplate)(e.target.value)} className={cn(DATE, s.fieldErrors?.templateId && "border-red-500")}>
                  <option value="">Taslak Seçiniz</option>{templates.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-surface-200 bg-surface-0 shadow">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
              <h2 className="flex items-center text-lg font-semibold text-white"><i className="material-icons mr-2">shopping_cart</i> Hizmetler ve Ürünler</h2>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setPicker(true)} className="inline-flex items-center rounded-lg bg-white px-4 py-2 text-sm font-medium text-blue-600 shadow-sm hover:bg-blue-50"><i className="material-icons mr-1 text-[18px]">add</i> Ürün/Hizmet Ekle</button>
                <button type="button" onClick={syncPrices} title="Tüm ürünlerin güncel fiyatlarını getir" className="inline-flex items-center rounded-lg bg-white px-4 py-2 text-sm font-medium text-green-700 shadow-sm hover:bg-green-50"><i className="material-icons mr-1 text-[18px]">sync</i> Fiyatları Güncelle</button>
              </div>
            </div>
            {s.fieldErrors?.items && <p className="border-danger px-6 pt-3 text-sm text-red-600">{s.fieldErrors.items[0]}</p>}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b-2 border-surface-200 bg-surface-50 max-md:hidden">
                  <tr>
                    <th className={cn(th, "text-left")}>Ürün/Hizmet</th><th className={cn(th, "text-center")}><abbr title="AK: Akredite, KD: Akredite değil" className="cursor-help no-underline">AK</abbr></th>
                    <th className={cn(th, "text-center")}>Periyot</th><th className={cn(th, "text-center")}>Adet / Ek Nokta</th>
                    <th className={cn(th, "text-right")}>Birim Fiyat</th><th className={cn(th, "text-right")}>Toplam Fiyat</th><th className={cn(th, "text-center")}>İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {items.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-text-muted">
                    <i className="material-icons mb-2 text-4xl opacity-50">inventory_2</i><p>Henüz ürün/hizmet eklenmedi</p>
                    <p className="mt-1 text-sm">Yukarıdaki &quot;Ürün/Hizmet Ekle&quot; butonuna tıklayarak ekleyin</p></td></tr>}
                  {items.map((i, n) => {
                    const p = i.productId ? productById.get(i.productId) : undefined;
                    const multi = p?.hasMultiplePoints || i.extraPointPrice > 0;
                    return (
                      <tr key={i.key} className="hover:bg-gray-50 dark:hover:bg-surface-100">
                        <td className="min-w-[200px] px-4 py-4"><div className="flex items-start gap-3">
                          <span className="inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-brand-700">{n + 1}</span>
                          <div className="flex-1 break-words px-3 py-2 text-sm font-medium leading-snug text-text-primary">{i.name}</div></div></td>
                        <td className="px-4 py-4 text-center">
                          <button type="button" onClick={() => upd(i.key, { isAccredited: !i.isAccredited })} title={i.isAccredited ? "Akredite" : "Akredite değil"}
                            className={cn("inline-flex items-center justify-center rounded px-2 py-1 text-xs font-bold", i.isAccredited ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>{i.isAccredited ? "AK" : "KD"}</button></td>
                        <td className="px-4 py-4 text-center"><div className="flex items-center justify-center gap-1">
                          <i className="material-icons text-[18px] text-purple-600">schedule</i>
                          <input type="number" min={0} placeholder="0" value={i.periodMonths ?? ""} onChange={(e) => upd(i.key, { periodMonths: e.target.value ? Number(e.target.value) : null })}
                            className="w-16 rounded border border-purple-300 bg-surface-0 px-2 py-1 text-center text-sm text-text-primary" />
                          <span className="text-xs text-text-secondary">ay</span></div></td>
                        <td className="px-4 py-4"><div className="flex flex-col gap-2">
                          <Stepper value={i.quantity} min={1} onChange={(v) => upd(i.key, { quantity: v })} />
                          {multi && <div className="flex items-center justify-center gap-1"><span className="text-[11px] text-text-muted">Ek nokta</span><Stepper value={i.extraPoints} min={0} onChange={(v) => upd(i.key, { extraPoints: v })} /></div>}
                        </div></td>
                        <td className="px-4 py-4 text-right">
                          <button type="button" onClick={() => setPriceEdit(i)} className="inline-block rounded-lg p-2 text-right hover:bg-blue-50">
                            <span className="block text-lg font-bold text-text-primary">{formatMoney(i.unitPrice)}</span>
                            {multi && <span className="block text-xs text-text-muted">+{formatMoney(i.extraPointPrice)} / ek nokta</span>}
                          </button></td>
                        <td className="px-4 py-4 text-right"><div className="text-xl font-bold text-brand-600">{formatMoney(lineTotal(i))}</div></td>
                        <td className="px-4 py-4 text-center"><button type="button" title="Sil" onClick={() => { setItems((x) => x.filter((y) => y.key !== i.key)); setTouched(true); }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"><i className="material-icons text-[20px]">delete</i></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t-2 border-surface-200 bg-surface-50 p-6">
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <h3 className="mb-3 flex items-center text-sm font-semibold text-text-secondary"><i className="material-icons mr-1 text-base">tune</i> Ek Ayarlar</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-text-secondary">İskonto</label>
                      <div className="flex gap-2">
                        <div className="flex-1"><input type="number" name="discountValue" min={0} step="0.01" value={discountValue} onChange={(e) => change(setDiscountValue)(num(e.target.value))} className={cn(inp, "text-sm")} /></div>
                        <div className="flex rounded-lg bg-surface-100 p-1">
                          {(["percent", "amount"] as const).map((t) => <button key={t} type="button" onClick={() => change(setDiscountType)(t)}
                            className={cn("rounded px-3 py-1 text-sm font-medium", discountType === t ? "bg-blue-600 text-white" : "text-text-secondary")}>{t === "percent" ? "%" : "₺"}</button>)}
                        </div>
                      </div>
                    </div>
                    <div><label className="mb-1 block text-xs font-medium text-text-secondary">Yol ve Ulaşım Bedeli (₺)</label>
                      <input type="number" name="transportCost" min={0} step="0.01" value={transportCost} onChange={(e) => change(setTransportCost)(num(e.target.value))} className={cn(inp, "text-sm")} /></div>
                    <label className="flex cursor-pointer select-none items-start gap-2">
                      <input type="checkbox" name="showVat" checked={showVat} onChange={(e) => change(setShowVat)(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-surface-200 accent-[#2563eb]" />
                      <span><span className="block text-xs font-medium text-text-primary">KDV gösterilsin</span>
                        <span className="mt-0.5 block text-[11px] text-text-muted">Kapatırsanız teklifte KDV satırı yer almaz ve genel toplam KDV&apos;siz gösterilir.</span></span>
                    </label>
                  </div>
                </div>
                <div>
                  <h3 className="mb-3 flex items-center text-sm font-semibold text-text-secondary"><i className="material-icons mr-1 text-base">calculate</i> Özet</h3>
                  <div className="space-y-3 rounded-lg border-2 border-surface-200 bg-surface-0 p-4">
                    <Sum k="Ara Toplam:" v={totals.gross} />
                    <Sum k="İskonto:" v={totals.discount} cls="text-red-600" />
                    <Sum k="Ulaşım:" v={totals.transport} />
                    <Sum k="Net Toplam:" v={totals.subtotal} />
                    {showVat && (rates.length > 1 ? totals.vatBreakdown.map((x) => <Sum key={x.rate} k={`KDV (%${x.rate}):`} v={x.amount} />)
                      : <Sum k={`KDV (%${rates[0] ?? 20}):`} v={vat} />)}
                    <div className="mt-3 border-t-2 border-surface-200 pt-3">
                      <div className="flex items-center justify-between"><span className="text-base font-bold text-text-primary">Genel Toplam:</span>
                        <span className="text-2xl font-bold text-blue-600">{formatMoney(showVat ? totals.total : totals.subtotal)}</span></div>
                      {!showVat && <p className="mt-1 text-[11px] text-text-muted">Tutarlara KDV dahil değildir.</p>}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="border-t border-surface-200 bg-surface-0 p-6">
              <label className="mb-2 flex items-center text-sm font-semibold text-text-secondary"><i className="material-icons mr-1 text-base">notes</i> Notlar</label>
              <textarea name="notes" rows={3} value={notes} onChange={(e) => change(setNotes)(e.target.value)} placeholder="Teklif ile ilgili notlarınız..." className={cn(inp, "text-sm")} />
            </div>
          </div>

          <div className="flex justify-end space-x-3">
            <Link href={init ? `/admin/offers/${init.id}` : "/admin/offers"} className="inline-flex items-center rounded-lg border border-surface-200 bg-surface-0 px-6 py-2 text-sm font-medium text-text-secondary hover:bg-surface-50">İptal</Link>
            <SaveBtn label={editing ? "Değişiklikleri Kaydet" : "Teklifi Kaydet"} />
          </div>
        </>)}
      </ActionForm>

      <AlertDialog open={askDraft} tone="warning" title="Kaydedilmemiş bilgiler" text="Kaydedilmemiş bilgileriniz var — geri yüklensin mi?" ok="Geri yükle" cancel="Yeni form" onOk={restore} onCancel={discard} />
      {picker && <ProductPicker products={products} counts={Object.fromEntries(items.filter((i) => i.productId).map((i) => [i.productId!, i.quantity]))} onPick={addProduct} onRemove={removeProduct} onClose={() => setPicker(false)} />}
      {priceEdit && <PriceModal item={priceEdit} multi={!!(priceEdit.productId && productById.get(priceEdit.productId)?.hasMultiplePoints) || priceEdit.extraPointPrice > 0}
        onSave={(u, e) => { upd(priceEdit.key, { unitPrice: u, extraPointPrice: e }); setPriceEdit(null); }} onClose={() => setPriceEdit(null)} />}
      {branchModal && companyId && <BranchModal companyId={companyId} onClose={() => setBranchModal(false)} onSaved={() => { setBranchModal(false); loadCtx(companyId, false); }} />}
    </div>
  );
}

function SaveBtn({ label }: { label: string }) {
  return <button type="submit" className="inline-flex items-center rounded-lg bg-brand-600 px-6 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"><i className="material-icons mr-1 text-[18px]">save</i><span>{label}</span></button>;
}
function Sum({ k, v, cls }: { k: string; v: number; cls?: string }) {
  return <div className="flex items-center justify-between text-sm"><span className="text-text-secondary">{k}</span><span className={cn("font-semibold text-text-primary", cls)}>{formatMoney(v)}</span></div>;
}
function Stepper({ value, min, onChange }: { value: number; min: number; onChange: (v: number) => void }) {
  const b = "inline-flex h-7 w-7 items-center justify-center rounded bg-gray-200 text-gray-700 hover:bg-gray-300";
  return (
    <div className="flex items-center justify-center gap-1">
      <button type="button" className={b} onClick={() => onChange(Math.max(min, value - 1))}><span className="material-icons text-[16px]">remove</span></button>
      <input type="number" min={min} value={value} onChange={(e) => onChange(Math.max(min, Number(e.target.value) || min))} className="w-14 rounded border border-surface-200 bg-surface-0 px-2 py-1 text-center text-sm text-text-primary" />
      <button type="button" className={b} onClick={() => onChange(value + 1)}><span className="material-icons text-[16px]">add</span></button>
    </div>
  );
}

function Modal({ children, onClose, cls }: { children: React.ReactNode; onClose: () => void; cls: string }) {
  return createPortal(
    <div className="fixed inset-0 z-50 h-full w-full overflow-y-auto bg-gray-600/50" onClick={onClose}>
      <div className={cls} onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>, document.body);
}

const PER = 10;
function ProductPicker({ products, counts, onPick, onRemove, onClose }: { products: ProductOpt[]; counts: Record<number, number>; onPick: (p: ProductOpt) => void; onRemove: (p: ProductOpt) => void; onClose: () => void }) {
  const [q, setQ] = useState(""); const [page, setPage] = useState(1);
  const norm = (s: string) => s.toLocaleLowerCase("tr");
  const list = products.filter((p) => norm(`${p.name} ${p.code ?? ""}`).includes(norm(q)));
  const pages = Math.max(1, Math.ceil(list.length / PER)), cur = Math.min(page, pages);
  const shown = list.slice((cur - 1) * PER, cur * PER);
  const pb = "px-3 py-1 text-sm border border-surface-200 rounded-md text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed";
  const th = "px-4 py-2 text-left text-xs font-medium text-text-muted uppercase tracking-wider";
  return (
    <div id="productModal" className="fixed inset-0 bg-gray-600 bg-opacity-50 bg-gray-600/50 overflow-y-auto h-full w-full z-50" role="dialog" aria-modal="true" aria-labelledby="productModalTitle" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-2/3 shadow-lg rounded-md bg-surface-0">
        <div className="flex justify-between items-center pb-3 border-b border-surface-200">
          <h3 id="productModalTitle" className="text-lg font-semibold text-text-primary">Ürün/Hizmet Seç</h3>
          <button type="button" onClick={onClose} aria-label="Kapat" className="text-gray-500 dark:text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><i className="material-icons" aria-hidden="true">close</i></button>
        </div>
        <div className="mt-4 flex justify-between items-center gap-3">
          <div className="flex-1"><input autoFocus type="text" data-odak-ilk="" aria-label="Ürün/Hizmet ara" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Ürün/Hizmet ara..." className="w-full px-3 py-2 border border-surface-200 rounded-lg focus:ring-2 focus:ring-brand-600 bg-surface-0 text-text-primary" /></div>
          <Link href="/admin/products/create" target="_blank" rel="noopener" className="inline-flex items-center gap-1 flex-shrink-0 text-xs font-medium text-brand-600 dark:text-brand-400 hover:text-brand-700 transition-colors"><span className="material-icons text-[16px]" aria-hidden="true">open_in_new</span> Yeni Hizmet </Link>
        </div>
        {list.length ? (
          <div className="mt-4 overflow-x-auto"><table className="min-w-full divide-y divide-surface-200">
            <thead className="bg-surface-50"><tr>
              <th className={th}>Ürün/Hizmet</th><th className={th}>Birim</th><th className={th}>Fiyat</th><th className="px-4 py-2 text-center text-xs font-medium text-text-muted uppercase tracking-wider">Ekle</th></tr></thead>
            <tbody id="productsContainer" className="bg-surface-0 divide-y divide-surface-200">{shown.map((p) => (
              <tr key={p.id} className="hover:bg-surface-100">
                <td className="px-4 py-3 text-sm text-text-primary">
                  <div>{p.name}</div>
                  {p.code && <div className="text-xs text-gray-500 dark:text-gray-400">{p.code}</div>}
                  {p.controlPeriodMonths ? <div className="text-xs text-purple-600 dark:text-purple-400 mt-0.5"><i className="material-icons text-[12px] align-middle" aria-hidden="true">schedule</i> {p.controlPeriodMonths} ay</div> : null}
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">{p.department ?? "-"}</td>
                <td className="px-4 py-3 text-sm text-text-primary"><div className="font-semibold">{formatMoney(p.price)}</div></td>
                <td className="px-4 py-3 text-center"><div className="flex items-center justify-center gap-2">
                  <button type="button" onClick={() => onRemove(p)} className={`product-remove-btn-${p.id} inline-flex items-center justify-center w-7 h-7 bg-red-600 hover:bg-red-700 text-white rounded-full transition-colors`} title="Azalt" aria-label="Azalt"><span className="material-icons text-[16px]" aria-hidden="true">remove</span></button>
                  <span className={`product-count-${p.id} text-sm font-bold text-text-primary min-w-[20px] text-center`}>{counts[p.id] ?? 0}</span>
                  <button type="button" onClick={() => onPick(p)} className="inline-flex items-center justify-center w-7 h-7 bg-green-600 hover:bg-green-700 text-white rounded-full transition-colors" title="Ekle" data-product-id={p.id} aria-label="Ekle"><span className="material-icons text-[16px]" aria-hidden="true">add</span></button>
                </div></td>
              </tr>))}</tbody>
          </table></div>
        ) : (
          <div className="py-12 text-center"><h3 className="mt-2 text-sm font-medium text-text-primary">Ürün bulunamadı</h3><p className="mt-1 text-sm text-text-muted">Arama kriterlerinize uygun ürün bulunamadı.</p></div>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-surface-200 pt-3">
          <div className="text-sm text-text-secondary"><span>{list.length} kayıttan {list.length ? (cur - 1) * PER + 1 : 0} - {Math.min(cur * PER, list.length)} arası gösteriliyor</span></div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={cur <= 1} onClick={() => setPage(cur - 1)} className={pb}>Önceki</button>
            <div className="flex items-center gap-1">{Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" onClick={() => setPage(n)} className={n === cur ? "px-3 py-1 text-sm rounded-md bg-brand-600 text-white" : "px-3 py-1 text-sm border border-surface-200 rounded-md text-text-secondary hover:bg-surface-100"}>{n}</button>))}</div>
            <button type="button" disabled={cur >= pages} onClick={() => setPage(cur + 1)} className={pb}>Sonraki</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PriceModal({ item, multi, onSave, onClose }: { item: Item; multi: boolean; onSave: (u: number, e: number) => void; onClose: () => void }) {
  const [u, setU] = useState(String(item.unitPrice)); const [e, setE] = useState(String(item.extraPointPrice));
  return (
    <Modal onClose={onClose} cls="relative left-1/2 top-1/2 w-11/12 max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-surface-0 p-6 shadow-lg">
      <div className="flex justify-between items-center mb-4"><h3 id="priceModalTitle" className="text-lg font-semibold text-text-primary">Fiyat Düzenle</h3>
        <button type="button" onClick={onClose} className="rounded text-gray-500 hover:text-gray-700"><i className="material-icons">close</i></button></div>
      <div className="space-y-4">
        <div><label className={cn(lbl, "mb-2")}>Birim Fiyat (₺)</label><input autoFocus type="number" step="0.01" min={0} value={u} onChange={(x) => setU(x.target.value)} className={inp} /></div>
        {multi && <div><label className={cn(lbl, "mb-2")}>Ek Nokta Fiyatı (₺)</label><input type="number" step="0.01" min={0} value={e} onChange={(x) => setE(x.target.value)} className={inp} /></div>}
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onClose} className="rounded-lg bg-surface-100 px-4 py-2 text-text-secondary hover:bg-surface-200">İptal</button>
        <button type="button" onClick={() => onSave(num(u), num(e))} className="rounded-lg bg-brand-600 px-4 py-2 text-white hover:bg-brand-700">Kaydet</button>
      </div>
    </Modal>
  );
}

function BranchModal({ companyId, onClose, onSaved }: { companyId: number; onClose: () => void; onSaved: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<Record<string, string[] | undefined>>({});
  const submit = (fd: FormData) => start(async () => {
    const r = await saveBranch(companyId, null, {}, fd);
    if (r.ok) { toast.success(r.message ?? "Şube eklendi."); onSaved(); } else { setErr(r.fieldErrors ?? {}); toast.error(r.error ?? "Kaydedilemedi."); }
  });
  const F = "w-full px-3 py-2 text-sm border border-surface-200 rounded-lg bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600";
  const L = "block text-xs font-medium text-text-secondary mb-1";
  const first = Object.values(err).find((v) => v?.length)?.[0];
  return createPortal(
    <div id="hizli-ekle-modal" className="fixed inset-0 z-[10000] items-center justify-center bg-black/50 p-4 flex" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <form action={submit} className="bg-surface-0 rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b border-surface-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center"><span className="material-icons text-blue-600 dark:text-blue-300" id="hizli-ekle-ikon" aria-hidden="true">store</span></div>
            <div><h3 className="text-base font-semibold text-text-primary" id="hizli-ekle-baslik">Yeni Şube</h3><p className="text-xs text-text-muted" id="hizli-ekle-alt">Seçili firmaya eklenir</p></div>
          </div>
          <button type="button" id="hizli-ekle-kapat" onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><span className="material-icons" aria-hidden="true">close</span></button>
        </div>
        <div className="p-5 space-y-3" id="hizli-ekle-alanlar">
          <div><label className={L}>Şube Adı <span className="text-red-500">*</span></label><input type="text" name="name" data-alan="name" autoFocus className={F} placeholder="Örn. Merkez, 2. Organize" /></div>
          <div><label className={L}>İl</label><input type="text" name="city" data-alan="city" className={F} placeholder="İsteğe bağlı" /></div>
          <div><label className={L}>Adres</label><input type="text" name="address" data-alan="address" className={F} placeholder="İsteğe bağlı" /></div>
          <input type="hidden" name="isActive" value="1" />
          <p id="hizli-ekle-hata" className={`${first ? "" : "hidden "}text-xs text-red-600 dark:text-red-400`}>{first}</p>
        </div>
        <div className="px-5 pb-5 flex items-center justify-end gap-2">
          <button type="button" id="hizli-ekle-vazgec" onClick={onClose} className="px-4 py-2 text-sm border border-surface-200 rounded-lg text-text-secondary hover:bg-surface-100 transition-colors"> Vazgeç </button>
          <button type="submit" id="hizli-ekle-kaydet" disabled={pending} className="px-4 py-2 text-sm font-medium bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"> Kaydet </button>
        </div>
      </form>
    </div>, document.body);
}
