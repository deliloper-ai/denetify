"use client";
import { DateInput } from "@/components/ui/flatpickr";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ActionForm } from "@/components/ui/form";
import { ComboSearch } from "@/components/ui/combo-search";
import { cn, formatDate, formatMoney, localDate } from "@/lib/utils";
import { companyContext } from "../offers/actions";
import { saveBranch } from "../companies/actions";
import { approvedOffers, saveWorkOrder } from "./actions";
import type { IsgKisayol } from "../isg-katip/preset";

type Opt = { value: number; label: string };
type StaffOpt = Opt & { email: string | null; departments: number[] };
type ProductOpt = { id: number; name: string; serviceCode?: string | null; extraPointPrice?: number; price: number; isAccredited: boolean; controlPeriodMonths: number | null; hasMultiplePoints: boolean; departmentId: number; department: string };
type Item = { key: string; id: number | null; productId: number; name: string; isAccredited: boolean; periodMonths: number | null; quantity: number; extraPoints: number; unitPrice: number; assignees?: (number | null)[] };
type Member = { userId: number; contractNo: string; locked?: boolean; hasContract?: boolean; name?: string };
type Ctx = Awaited<ReturnType<typeof companyContext>>;
type Offers = Awaited<ReturnType<typeof approvedOffers>>;
export type WoInit = {
  id: number; companyId: number; branchId: number | null; contactUserId: number | null; offerId: number | null; inspectionAddress: string;
  openedOn: string; startAt: string; endAt: string; notes: string | null; staff: { userId: number; contractNo: string | null }[]; items: Omit<Item, "key">[];
};

const k = () => Math.random().toString(36).slice(2);
const inp = "w-full rounded border border-surface-200 bg-surface-0 px-3 py-2 text-text-primary focus:border-brand-600 focus:ring-2 focus:ring-brand-600";
const lbl = "block text-sm font-medium text-text-secondary";
const Req = () => <><span className="text-red-500">*</span><span className="sr-only">(zorunlu)</span></>;
const card = "rounded border border-surface-200 bg-surface-0 p-6 shadow-sm";
const H2 = ({ icon, children, mb = "mb-6" }: { icon: string; children: React.ReactNode; mb?: string }) => <h2 className={`${mb} flex items-center text-lg font-semibold text-text-primary`}><i className="material-icons mr-2 text-blue-600">{icon}</i> {children}</h2>;
// Orijinal duzlemFormHata: alanın altına p.dz-field-error, alana .is-invalid
const Err = ({ e }: { e?: string[] }) => (e ? <p className="dz-field-error text-xs mt-1" aria-live="polite">{e[0]}</p> : null);
// Orijinal: muayene adresine yalnız firma/şube "adres" alanı yazılır (ilçe/il eklenmez)
const addr = (a?: string | null, _d?: string | null, _c?: string | null) => a ?? "";

export function WorkOrderForm({ init, saveAs, companies, products, staff, initialCtx, presetCompany, isgKisayol, presetOffer }: {
  init?: WoInit; saveAs?: boolean; companies: Opt[]; products: ProductOpt[]; staff: StaffOpt[]; initialCtx?: Ctx; presetCompany?: number;
  isgKisayol?: IsgKisayol; presetOffer?: { id: number; items: Omit<Item, "key" | "id">[] };
}) {
  const [companyId, setCompanyId] = useState<number | null>(init?.companyId ?? presetCompany ?? null);
  const [ctx, setCtx] = useState<Ctx>(initialCtx ?? null);
  const [branchId, setBranchId] = useState(init?.branchId ? String(init.branchId) : isgKisayol?.company?.branchId ? String(isgKisayol.company.branchId) : "");
  const [contactId, setContactId] = useState(init?.contactUserId ? String(init.contactUserId) : "");
  const [address, setAddress] = useState(init?.inspectionAddress ?? "");
  const [offerId, setOfferId] = useState<number | null>(init?.offerId ?? presetOffer?.id ?? null);
  const [items, setItems] = useState<Item[]>(init ? init.items.map((i) => ({ ...i, id: saveAs ? null : i.id, key: k() })) : (presetOffer?.items ?? []).map((i) => ({ ...i, id: null, key: k() })));
  const [team, setTeam] = useState<Member[]>(init?.staff.length ? init.staff.map((s) => ({ userId: s.userId, contractNo: s.contractNo ?? "" })) : isgKisayol?.personnel ? [{ userId: isgKisayol.personnel.id, contractNo: isgKisayol.contractNo, locked: true, hasContract: true, name: isgKisayol.personnel.name }] : []);
  const [rev, setRev] = useState(0);
  const [dismissed, setDismissed] = useState<number[]>([]);
  const [menu, setMenu] = useState(false);
  const [picker, setPicker] = useState(false);
  const [offers, setOffers] = useState<Offers | "need-company" | null>(null);
  const [branchModal, setBranchModal] = useState(false);
  const [pending, start] = useTransition();

  const loadCtx = (id: number, resetAddr: boolean) => start(async () => {
    const c = await companyContext(id);
    setCtx(c); setRev((r) => r + 1);
    if (c && resetAddr) { setAddress(addr(c.address, c.district, c.city)); if (c.contacts[0]) setContactId(String(c.contacts[0].value)); }
  });
  useEffect(() => { if (companyId && !initialCtx) loadCtx(companyId, !init); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Orijinal WO_SHORTCUT: sözleşmedeki firma/personel sistemde yoksa uyarı
  const isgUyarildi = useRef(false);
  useEffect(() => {
    const k = isgKisayol;
    if (!k || isgUyarildi.current) return;
    isgUyarildi.current = true;
    if (!k.company && k.companyTitle) toast.warning("Firma eşleşmedi", { description: `Sözleşmedeki firma Denetify'da bulunamadı: "${k.companyTitle}". Lütfen Firma adımında seçin veya yeni firma ekleyin.`, duration: 8000 });
    if (!k.personnel && k.personnelName) toast.warning("Personel eşleşmedi", { description: `Sözleşmedeki personel Denetify'da bulunamadı: "${k.personnelName}". İş emrini kaydetmek için personeli sisteme eklemeniz gerekir.`, duration: 8000 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Orijinal loadProducts: kısayolda eşleşen ürün yoksa bir kez bilgi verip tüm aktif ürünleri listeler
  const isgUrun = useMemo(() => (isgKisayol?.productIds.length ? products.filter((p) => isgKisayol.productIds.includes(p.id)) : products), [isgKisayol, products]);
  const urunAc = () => {
    if (isgKisayol && !isgKisayol.productIds.length && !(window as unknown as { _isgFallbackToastShown?: boolean })._isgFallbackToastShown) {
      (window as unknown as { _isgFallbackToastShown?: boolean })._isgFallbackToastShown = true;
      toast.info("Departman eşleşmedi", { description: "Sözleşmedeki ekipmanlara bağlı departman eşleşmesi bulunamadı. Tüm aktif ürün/hizmetler listeleniyor.", duration: 7000 });
    }
    setPicker(true);
  };
  const pickCompany = (v: string) => { const id = Number(v) || null; setCompanyId(id); setBranchId(""); setContactId(""); setCtx(null); setOfferId(null); if (id) loadCtx(id, true); };
  const pickBranch = (v: string) => {
    setBranchId(v);
    const b = ctx?.branches.find((x) => String(x.value) === v);
    setAddress(b?.address ? addr(b.address, b.district, b.city) : ctx ? addr(ctx.address, ctx.district, ctx.city) : "");
  };
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const staffBy = useMemo(() => new Map(staff.map((s) => [s.value, s])), [staff]);
  // Orijinal addProductAsItem / removeProductFromItems: aynı ürün tekrar eklenirse adet artar
  const addProduct = (p: ProductOpt) => {
    const ex = items.find((i) => i.productId === p.id);
    if (ex) { setItems((x) => x.map((i) => (i.key === ex.key ? { ...i, quantity: i.quantity + 1 } : i))); toast.success(`${p.name} miktarı artırıldı (${ex.quantity + 1})`, { duration: 1000 }); }
    else { setItems((x) => [...x, { key: k(), id: null, productId: p.id, name: p.name, isAccredited: p.isAccredited, periodMonths: p.controlPeriodMonths, quantity: 1, extraPoints: 0, unitPrice: p.price }]); toast.success(`${p.name} eklendi`, { duration: 1000 }); }
  };
  const removeProduct = (p: ProductOpt) => {
    const ex = items.find((i) => i.productId === p.id); if (!ex) return;
    if (ex.quantity > 1) { setItems((x) => x.map((i) => (i.key === ex.key ? { ...i, quantity: i.quantity - 1 } : i))); toast.info(`${ex.name} miktarı azaltıldı (${ex.quantity - 1})`, { duration: 1000 }); }
    else { setItems((x) => x.filter((i) => i.key !== ex.key)); toast.info(`${ex.name} kaldırıldı`, { duration: 1000 }); }
  };
  const upd = (key: string, patch: Partial<Item>) => setItems((x) => x.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  // Görev atama: her rapor için varsayılan = hizmetin departmanındaki seçili personel (sırayla), yoksa tek personel, yoksa havuz
  const plan = items.map((it) => {
    const p = byId.get(it.productId);
    const eligible = team.filter((m) => p && staffBy.get(m.userId)?.departments.includes(p.departmentId)).map((m) => m.userId);
    const def = (n: number) => (eligible.length ? eligible[n % eligible.length] : team.length === 1 ? team[0].userId : null);
    const picks = Array.from({ length: it.quantity }, (_, n) => (it.assignees && it.assignees[n] !== undefined ? it.assignees[n] : def(n)));
    return { it, p, eligible, picks };
  });
  const uncovered = plan.filter((x) => team.length && !x.eligible.length);
  const noContract = plan.reduce((a, x) => a + x.picks.filter((u) => u && !team.find((m) => m.userId === u)?.contractNo).length, 0);
  const setPick = (key: string, n: number, v: number | null, len: number, current: (number | null)[]) => upd(key, { assignees: Array.from({ length: len }, (_, i) => (i === n ? v : current[i])) });

  // Orijinal eksikler(): kaydetmeden önce istemci doğrulaması
  const [cerr, setCerr] = useState<Record<string, string>>({});
  const validate = (e: React.FormEvent<HTMLDivElement>) => {
    const fd = new FormData(e.target as HTMLFormElement), h: Record<string, string> = {};
    if (!companyId) h.companyId = "Lütfen bir firma seçin.";
    else {
      if (!address.trim()) h.inspectionAddress = "Lütfen muayene adresi girin.";
      if (!contactId) h.contactUserId = "Lütfen müşteri yetkilisi seçin.";
    }
    if (!fd.get("startAt")) h.startAt = "Lütfen iş başlangıç tarihini girin.";
    if (!fd.get("endAt")) h.endAt = "Lütfen iş bitiş tarihini girin.";
    if (!items.length) h.items = "Lütfen en az bir ürün/hizmet ekleyin.";
    if (!team.length) h.staff = "Lütfen en az bir personel atayın.";
    setCerr(h);
    if (Object.keys(h).length) {
      e.preventDefault(); e.stopPropagation();
      toast.error("Lütfen işaretli alanları düzeltin.");
      setTimeout(() => document.querySelector(".is-invalid")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    }
  };
  return (
    <div onSubmitCapture={validate} className="contents">
    <ActionForm action={saveWorkOrder.bind(null, init?.id ?? null, !!saveAs)} className="dz-wo-form space-y-6 pb-28">
      {(s0) => { const s = { ...s0, fieldErrors: { ...s0.fieldErrors, ...Object.fromEntries(Object.entries(cerr).map(([k, v]) => [k, [v]])) } as Record<string, string[] | undefined> }; return (<>
        {isgKisayol && <input type="hidden" name="isgContractId" value={isgKisayol.id} />}
        <input type="hidden" name="companyId" value={companyId ?? ""} />
        <input type="hidden" name="offerId" value={offerId ?? ""} />
        <input type="hidden" name="items" value={JSON.stringify(plan.map(({ it, picks }) => { const { key: _k, ...rest } = it; void _k; return { ...rest, assignees: picks }; }))} />
        <input type="hidden" name="staff" value={JSON.stringify(team.map((t) => ({ userId: t.userId, contractNo: t.contractNo || null })))} />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <div className={card}>
            <H2 icon="business">Müşteri Bilgileri</H2>
            <div className="space-y-4">
              <div className="relative custom-select-wrapper">
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="company-search" className="block text-sm font-medium text-text-secondary"> Müşteri <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span> </label>
                  <Link href="/admin/companies/create" target="_blank" rel="noopener" className="dz-wo-quick inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 transition-colors dark:text-brand-400"><span className="material-icons text-[16px]" aria-hidden="true">open_in_new</span> Yeni Firma </Link>
                </div>
                <ComboSearch key={`c${rev}`} id="company" variant="company" square required options={companies} value={companyId ? String(companyId) : ""} onChange={pickCompany} initialText={isgKisayol && !isgKisayol.company ? isgKisayol.companyTitle : undefined} placeholder="Firma ara..." ariaLabel="Firma" invalid={!!s.fieldErrors?.companyId} />
                <Err e={s.fieldErrors?.companyId} />
              </div>
              <div id="branch_section" className={companyId && ctx?.branches.length ? "" : "hidden"}>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="company_branch_id" className="block text-sm font-medium text-text-secondary">Şube</label>
                  <button type="button" id="hizli-sube-btn" onClick={() => setBranchModal(true)} className="dz-wo-quick inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 transition-colors dark:text-brand-400"><span className="material-icons text-[16px]" aria-hidden="true">add_circle_outline</span> Yeni Şube </button>
                </div>
                <select id="company_branch_id" name="branchId" value={branchId} onChange={(e) => pickBranch(e.target.value)} className="w-full px-3 py-2 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600">
                  <option value="">Şube seçmek istemiyorum</option>{(ctx?.branches ?? []).map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
                <p className="text-xs text-text-muted dark:text-gray-400 mt-1">Şube seçilirse muayene adresi otomatik güncellenir.</p>
              </div>
              <div id="address_section" className={companyId ? "" : "hidden"}>
                <label htmlFor="inspection_address" className="block text-sm font-medium text-text-secondary mb-2"> Muayene Adresi <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span> </label>
                <input autoComplete="off" type="text" id="inspection_address" name="inspectionAddress" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Muayene adresi..." className={cn("w-full px-3 py-2 border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600", s.fieldErrors?.inspectionAddress && "is-invalid")} />
                <p className="text-xs text-text-muted dark:text-gray-400 mt-1">{init && !saveAs ? "Şube değiştirilirse muayene adresi otomatik güncellenir." : "Firma adresi otomatik getirilir, şube seçilirse şube adresi yansır. İsteğe bağlı düzenleyebilirsiniz."}</p>
                <Err e={s.fieldErrors?.inspectionAddress} />
              </div>
              <div id="official_section" className={cn("relative custom-select-wrapper", !companyId && "hidden")}>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="official-search" className="block text-sm font-medium text-text-secondary"> Müşteri Yetkilisi <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span> </label>
                  <Link href={`/admin/companies-users/create?company_id=${companyId ?? ""}`} target="_blank" rel="noopener" id="yeni-yetkili-link" className="dz-wo-quick inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700 transition-colors dark:text-brand-400"><span className="material-icons text-[16px]" aria-hidden="true">open_in_new</span> Yeni Yetkili </Link>
                </div>
                <ComboSearch key={`u${rev}`} id="official" name="contactUserId" variant="official" square options={(ctx?.contacts ?? []).map((c) => ({ value: c.value, label: c.label, sub: c.email }))} value={contactId} onChange={setContactId} placeholder="Yetkili ara..." ariaLabel="Müşteri Yetkilisi" invalid={!!s.fieldErrors?.contactUserId} />
                <Err e={s.fieldErrors?.contactUserId} />
              </div>
            </div>
          </div>

          <div className={card}>
            <H2 icon="event">İş Emri Ayarları</H2>
            <div className="space-y-4">
              <div><label className={cn(lbl, "mb-2")}>İş Emri Açılış Tarihi <Req /></label><DateInput id="work_order_date" name="openedOn" required defaultValue={saveAs ? localDate() : init?.openedOn ?? localDate()} className={inp} ariaLabel="İş Emri Açılış Tarihi" /></div>
              <div><label className={cn(lbl, "mb-2")}>Görev Başlangıç Tarihi <Req /></label><DateInput enableTime defaultHour={8} id="start_date" name="startAt" required defaultValue={init?.startAt ?? `${localDate(new Date(), 3)}T08:00`} className={cn(inp, s.fieldErrors?.startAt && "is-invalid")} ariaLabel="Görev Başlangıç Tarihi" /><Err e={s.fieldErrors?.startAt} /></div>
              <div><label className={cn(lbl, "mb-2")}>Görev Bitiş Tarihi <Req /></label><DateInput enableTime defaultHour={18} id="end_date" name="endAt" required defaultValue={init?.endAt ?? `${localDate(new Date(), 3)}T18:00`} className={cn(inp, s.fieldErrors?.endAt && "is-invalid")} ariaLabel="Görev Bitiş Tarihi" /><Err e={s.fieldErrors?.endAt} /></div>
              <PersonnelSearch kilitNo={isgKisayol?.contractNo} options={staff.filter((x) => !team.some((m) => m.userId === x.value))} invalid={!!s.fieldErrors?.staff}
                onPick={(id) => setTeam((t) => [...t, { userId: id, contractNo: "" }])} />
              <Err e={s.fieldErrors?.staff} />
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Personel Sözleşme Numaraları</label>
                <div id="selected-personnel" className="space-y-2">{team.map((m, idx) => { const u = staffBy.get(m.userId); return (
                  <div key={m.userId} className="">
                    <div className="p-3 bg-blue-50 dark:bg-blue-900/50 border border-blue-200 dark:border-blue-700 rounded-lg" data-field={`assigned_personnel.${idx}.user_id`}>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-md bg-green-100 dark:bg-green-900 flex items-center justify-center text-green-600 dark:text-green-300 font-bold text-xs flex-shrink-0"> {(u?.label ?? m.name ?? "").charAt(0).toLocaleUpperCase("tr-TR")} </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-text-primary truncate flex items-center gap-1.5"> {u?.label ?? m.name} {m.hasContract && <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-medium rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" title="Geçerli İSG Katip sözleşmesi var"><span className="material-icons text-[10px] leading-none">policy</span> İSG ✓ </span>} </div>
                          <div className="text-[10px] text-text-muted">{u?.email}</div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button type="button" onClick={() => setTeam((t) => t.filter((x) => x.userId !== m.userId))} className="text-text-muted hover:text-red-600 transition-colors dark:hover:text-red-400" title="Personeli çıkar" aria-label="Personeli çıkar"><i className="material-icons text-[18px]" aria-hidden="true">close</i></button>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <i className="material-icons text-[15px] text-text-muted dark:text-gray-400 flex-shrink-0" title="İSG Katip Sözleşme No" aria-hidden="true">badge</i>
                        <input type="text" value={m.contractNo} readOnly={m.locked} placeholder="Sözleşme No" data-field={`assigned_personnel.${idx}.contract_id`} title={m.locked ? "Sözleşme İSG Katip sözleşmesinden sabittir" : "İSG Katip sözleşme numarasını elle girebilirsiniz"}
                          onChange={(e) => setTeam((t) => t.map((x) => (x.userId === m.userId ? { ...x, contractNo: e.target.value } : x)))}
                          className={`flex-1 min-w-0 px-2 py-1 text-xs border border-surface-200 rounded bg-surface-0 text-text-primary focus:ring-1 focus:ring-brand-600 focus:border-brand-600 ${m.locked ? "opacity-70 cursor-not-allowed bg-gray-100 dark:bg-gray-800" : ""}`} />
                      </div>
                    </div>
                    {!m.contractNo && !dismissed.includes(m.userId) && (!companyId || !items.length) && (
                      <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-orange-50 dark:bg-orange-900/30 border-orange-200 dark:border-orange-700 border rounded-lg text-xs text-orange-700 dark:text-orange-300" id={`contract-alert-${m.userId}`}>
                        <i className="material-icons text-[16px] text-orange-500 flex-shrink-0 mt-0.5" aria-hidden="true">warning</i>
                        <span className="flex-1">İSG Katip sözleşmesi için önce firma ve en az bir hizmet seçin.</span>
                        <button type="button" onClick={() => setDismissed((d) => [...d, m.userId])} className="text-orange-600 dark:text-orange-400 hover:text-orange-600 flex-shrink-0"><i className="material-icons text-[14px]" aria-hidden="true">close</i></button>
                      </div>)}
                  </div>); })}
                </div>
                {!team.length && <p id="no-personnel-text" className="text-xs text-text-muted">Lütfen önce personel seçimi yapın.</p>}
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded border border-surface-200 bg-surface-0 shadow-sm">
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4">
            <h2 className="flex items-center text-lg font-semibold text-white"><i className="material-icons mr-2">shopping_cart</i> Hizmetler ve Ürünler</h2>
            <AddMenu open={menu} setOpen={setMenu} onProduct={urunAc} onOffer={() => {
              if (!companyId) { setOffers("need-company"); return; }
              start(async () => setOffers(await approvedOffers(companyId)));
            }} />
          </div>
          {offerId && !(init && !saveAs) && <div className="flex items-center gap-2 border-b border-surface-200 bg-green-50 px-6 py-2 text-sm text-green-800"><i className="material-icons text-[18px]">link</i>Kalemler tekliften aktarıldı.<button type="button" className="ml-auto text-xs underline" onClick={() => setOfferId(null)}>Bağlantıyı kaldır</button></div>}
          <div className={cn("overflow-x-auto", s.fieldErrors?.items && "is-invalid")} data-field="items">
            <table className="w-full">
              <thead className="border-b-2 border-surface-200 bg-surface-50"><tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-text-secondary">Ürün/Hizmet</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-text-secondary">{init && !saveAs ? <abbr title="AK: Akredite, KD: Akredite değil" className="no-underline cursor-help">AK</abbr> : "Akredite"}</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-text-secondary">{init && !saveAs ? "Periyot" : "Periyot (Ay)"}</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-text-secondary">Adet / Ek Nokta</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-text-secondary">İşlem</th></tr></thead>
              <tbody id="itemsBody" className="divide-y divide-surface-200">
                {items.length === 0 && <tr><td colSpan={5} className="px-4 py-12 text-center text-text-muted"><i className="material-icons text-4xl mb-2 opacity-50 dark:opacity-80" aria-hidden="true">inventory_2</i>
                  <p>Henüz ürün/hizmet eklenmedi</p><p className="mt-1 text-sm">Yukarıdaki &quot;Ekle&quot; menüsünden &quot;Ürün/Hizmet Ekle&quot;yi seçerek ekleyin</p></td></tr>}
                {items.map((i, n) => { const multi = byId.get(i.productId)?.hasMultiplePoints || i.extraPoints > 0; return (
                  <tr key={i.key} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td className="px-4 py-4 min-w-[200px]"><div className="flex items-start gap-3">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-300 text-xs font-bold">{n + 1}</span>
                      <div className="flex-1 px-3 py-2 text-sm text-gray-900 dark:text-white font-medium leading-snug break-words" data-field={`items.${n}.name`}>{i.name || "-"}</div></div></td>
                    <td className="px-4 py-4 text-center">
                      <span className={`inline-flex items-center justify-center px-2 py-1 text-xs font-bold rounded ${i.isAccredited ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-200" : "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-200"}`} title={i.isAccredited ? "Akredite" : "Akredite değil"}>{i.isAccredited ? "AK" : "KD"}</span></td>
                    <td className="px-4 py-4 text-center"><div className="flex items-center justify-center gap-1">
                      <i className="material-icons text-purple-600 dark:text-purple-400 text-[18px]">schedule</i>
                      <input inputMode="numeric" type="number" min={0} step={1} placeholder="0" data-field={`items.${n}.control_period`} value={i.periodMonths ?? ""} onChange={(e) => upd(i.key, { periodMonths: e.target.value ? Number(e.target.value) : null })}
                        className="w-16 px-2 py-1 border border-purple-300 dark:border-purple-600 rounded dark:bg-gray-700 dark:text-white text-sm text-center focus:ring-2 focus:ring-purple-500" />
                      <span className="text-xs text-text-secondary">ay</span></div></td>
                    <td className="px-4 py-4"><div className="flex flex-col gap-2">
                      <Stepper value={i.quantity} min={1} field={`items.${n}.quantity`} onChange={(v) => upd(i.key, { quantity: v })} />
                      {multi && <Stepper blue value={i.extraPoints} min={0} field={`items.${n}.additional_points`} onChange={(v) => upd(i.key, { extraPoints: v })} />}
                    </div></td>
                    <td className="px-4 py-4 text-center"><button type="button" onClick={() => setItems((x) => x.filter((y) => y.key !== i.key))} className="inline-flex items-center justify-center w-8 h-8 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors dark:text-red-400" title="Sil" aria-label="Sil"><i className="material-icons text-[20px]" aria-hidden="true">delete</i></button></td>
                  </tr>); })}
              </tbody>
            </table>
          </div>
          <Err e={s.fieldErrors?.items} />
        </div>

        <div className={card}>
          <H2 icon="notifications" mb="mb-4">Bilgilendirme Ayarları</H2>
          <label className={cn(lbl, "mb-2")}>Açıklama</label>
          <textarea name="notes" rows={3} defaultValue={init?.notes ?? ""} placeholder="İş emri ile ilgili açıklama / not..." className={cn(inp, "text-sm")} />
        </div>

        {/* Orijinalde #coverage-panel, class="hidden" aria-hidden="true" bir kapsayıcının içinde: ekranda görünmez */}
        <div className="hidden" aria-hidden="true"><div id="coverage-panel" className={card}>
          <div className="mb-4 flex items-start justify-between gap-4"><div>
            <h2 className="flex items-center text-lg font-semibold text-text-primary"><i className="material-icons mr-2 text-blue-600">assignment_ind</i> Görev Atama Önizleme</h2>
            <p className="mt-1 text-xs text-text-muted">Her raporun hangi personele gideceğini görebilir ve listeden değiştirebilirsiniz. Başlanmış/onaylı raporların ataması korunur.</p></div></div>
          {!items.length || !team.length ? <p className="text-sm italic text-text-muted">Hizmet ekleyip personel seçtiğinizde burada görev dağılımı görüntülenir.</p> : (<>
            {uncovered.length === 0
              ? <div className="mb-4 flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"><span className="material-icons text-[18px]">check_circle</span>Tüm {items.length} hizmet için en az bir uygun personel mevcut.</div>
              : <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"><span className="material-icons text-[18px]">warning</span>{uncovered.map((x) => x.it.name).join(", ")} için seçili personellerde departman eşleşmesi yok. Eksik kapsama olsa bile iş emrini oluşturabilirsiniz.</div>}
            {noContract > 0 && <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><span className="material-icons text-[18px]">policy</span>{noContract} rapor için İSG Katip sözleşmesi bulunamadı. Atanan personelin sözleşme numarası boş.</div>}
            <div className="space-y-2">{plan.map(({ it, p, eligible, picks }) => (
              <div key={it.key} className="rounded-lg border border-surface-200 p-3">
                <div className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium text-text-primary">{it.name}</span>{it.quantity > 1 && <span className="text-xs text-text-muted">×{it.quantity} rapor</span>}
                  {p?.department && <span className="rounded-full bg-surface-100 px-2 py-0.5 text-xs text-text-secondary">{p.department}</span>}</div>
                <div className="mt-2 text-xs text-text-muted"><span className="material-icons align-middle text-[14px]">list_alt</span> Rapor Atama Planı (seçimi değiştirmek için tıklayın)</div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{picks.map((u, n) => (
                  <label key={n} className="flex items-center gap-2 text-sm">
                    <span className={cn("material-icons text-[16px]", u ? (eligible.includes(u) ? "text-green-600" : "text-amber-600") : "text-text-muted")}>{u ? (eligible.includes(u) ? "check_circle" : "edit") : "radio_button_unchecked"}</span>
                    <span className="whitespace-nowrap text-text-secondary">Rapor {n + 1} →</span>
                    <select value={u ?? ""} onChange={(e) => setPick(it.key, n, e.target.value ? Number(e.target.value) : null, it.quantity, picks)} className="min-w-0 flex-1 rounded border border-surface-200 bg-surface-0 px-2 py-1 text-sm text-text-primary">
                      <option value="">Havuz (atanmamış)</option>
                      {team.map((m) => <option key={m.userId} value={m.userId}>{staffBy.get(m.userId)?.label}{eligible.includes(m.userId) ? "" : " (departman dışı)"}</option>)}
                    </select>
                  </label>))}</div>
              </div>))}</div>
          </>)}
        </div></div>

        <div className={init && !saveAs ? "flex flex-col sm:flex-row sm:justify-end gap-3 pt-2" : "flex justify-end pt-2"}>
          {init && !saveAs && <SaveAsBtn />}
          <SubmitBtn edit={!!init && !saveAs} label={init && !saveAs ? "İş Emrini Güncelle" : "İş Emrini Kaydet"} />
        </div>

        {picker && <ProductPicker products={isgUrun} counts={new Map(items.map((i) => [i.productId, i.quantity]))} onPick={addProduct} onRemove={removeProduct} onClose={() => setPicker(false)} />}
        {offers && <OfferImport offers={offers} loading={pending} onClose={() => setOffers(null)} onPick={(o) => { setOfferId(o.id); setItems(o.items.map((i) => ({ ...i, id: null, key: k() }))); setOffers(null); toast.success(`Teklif aktarıldı (${o.items.length} kalem)`); }} />}
        {branchModal && companyId && <BranchModal companyId={companyId} onClose={() => setBranchModal(false)} onSaved={() => { setBranchModal(false); loadCtx(companyId, false); }} />}
      </>); }}
    </ActionForm>
    </div>
  );
}

function AddMenu({ open, setOpen, onProduct, onOffer }: { open: boolean; setOpen: (v: boolean) => void; onProduct: () => void; onOffer: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h);
  }, [open, setOpen]);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} className="inline-flex items-center rounded-lg bg-white px-4 py-2 text-sm font-medium text-blue-600 shadow-sm hover:bg-blue-50"><i className="material-icons mr-1 text-[18px]">add</i> Ekle <i className="material-icons ml-1 text-[16px]">arrow_drop_down</i></button>
      {open && <div className="absolute right-0 z-50 mt-2 w-52 rounded border border-surface-200 bg-surface-0 shadow-lg">
        <button type="button" onClick={() => { setOpen(false); onProduct(); }} className="flex w-full items-center gap-3 rounded-t-lg px-4 py-3 text-sm text-text-secondary hover:bg-surface-50"><i className="material-icons text-[20px] text-blue-600">build</i> Ürün/Hizmet Ekle</button>
        <button type="button" onClick={() => { setOpen(false); onOffer(); }} className="flex w-full items-center gap-3 rounded-b-lg border-t border-gray-100 px-4 py-3 text-sm text-text-secondary hover:bg-surface-50"><i className="material-icons text-[20px] text-green-600">description</i> Tekliften Aktar</button>
      </div>}
    </div>
  );
}

function Stepper({ value, min, onChange, blue, field }: { value: number; min: number; onChange: (v: number) => void; blue?: boolean; field?: string }) {
  const b = blue ? "inline-flex items-center justify-center w-7 h-7 bg-blue-100 hover:bg-blue-200 dark:bg-blue-900 dark:hover:bg-blue-800 text-blue-700 dark:text-blue-200 rounded transition-colors"
    : "inline-flex items-center justify-center w-7 h-7 bg-gray-200 hover:bg-gray-300 dark:bg-gray-600 dark:hover:bg-gray-500 text-gray-700 dark:text-white rounded transition-colors";
  return (
    <div className="flex items-center justify-center gap-1">
      <button type="button" className={b} onClick={() => onChange(Math.max(min, value - 1))}><span className="material-icons text-[16px]">remove</span></button>
      <input inputMode="numeric" type="number" min={min} step={1} value={value} placeholder={blue ? "0" : undefined} data-field={field} onChange={(e) => onChange(Math.max(min, parseInt(e.target.value) || min))}
        className={blue ? "w-14 px-2 py-1 border border-blue-300 dark:border-blue-600 rounded dark:bg-gray-700 dark:text-white text-sm text-center focus:ring-2 focus:ring-blue-500"
          : "w-14 px-2 py-1 border border-gray-300 dark:border-slate-500 rounded dark:bg-gray-700 dark:text-white text-sm text-center focus:ring-2 focus:ring-blue-500"} />
      <button type="button" className={b} onClick={() => onChange(value + 1)}><span className="material-icons text-[16px]">add</span></button>
    </div>
  );
}

const Overlay = ({ children, onClose, top = "top-20", w = "w-11/12 md:w-3/4 lg:w-2/3" }: { children: React.ReactNode; onClose: () => void; top?: string; w?: string }) => createPortal(
  <div className="fixed inset-0 z-50 h-full w-full overflow-y-auto bg-gray-600/50" onClick={onClose}>
    <div className={`relative ${top} mx-auto rounded border border-surface-200 bg-surface-0 p-5 shadow-lg ${w}`} onClick={(e) => e.stopPropagation()}>{children}</div>
  </div>, document.body);
const Head = ({ title, icon, onClose }: { title: string; icon?: string; onClose: () => void }) => (
  <div className="flex items-center justify-between border-b border-surface-200 pb-3">
    <h3 className="flex items-center text-lg font-semibold text-text-primary">{icon && <i className="material-icons mr-2 text-green-600">{icon}</i>}{title}</h3>
    <button type="button" onClick={onClose} className="rounded text-text-muted hover:text-text-primary"><i className="material-icons">close</i></button>
  </div>);

const PER = 10;
/** Orijinal #productModal (renderProducts / updateProductPagination) */
function ProductPicker({ products, counts, onPick, onRemove, onClose }: { products: ProductOpt[]; counts: Map<number, number>; onPick: (p: ProductOpt) => void; onRemove: (p: ProductOpt) => void; onClose: () => void }) {
  const [q, setQ] = useState(""); const [page, setPage] = useState(0);
  const norm = (s: string) => s.toLocaleLowerCase("tr-TR");
  const t = norm(q.trim());
  const list = t ? products.filter((p) => norm(p.name).includes(t) || norm(p.serviceCode ?? "").includes(t)) : products;
  const total = Math.ceil(list.length / PER);
  const rows = list.slice(page * PER, page * PER + PER);
  let sp = Math.max(0, page - 2); const ep = Math.min(total - 1, sp + 4); if (ep - sp < 4) sp = Math.max(0, ep - 4);
  const nb = "px-3 py-1 border border-surface-200 rounded bg-surface-0 text-text-secondary hover:bg-surface-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-crm";
  return createPortal(
    <div id="productModal" className="dz-wo-form fixed inset-0 bg-gray-600/50 overflow-y-auto h-full w-full z-50" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="productModalBaslik" className="relative top-20 mx-auto p-5 border border-surface-200 w-11/12 md:w-3/4 lg:w-2/3 shadow-lg rounded bg-surface-0">
        <div className="flex justify-between items-center pb-3 border-b border-surface-200">
          <h3 id="productModalBaslik" className="text-lg font-semibold text-text-primary">Ürün/Hizmet Seç</h3>
          <button type="button" onClick={onClose} aria-label="Kapat" className="text-text-muted hover:text-text-secondary rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"><i className="material-icons" aria-hidden="true">close</i></button>
        </div>
        <div className="mt-4 flex justify-between items-center gap-3"><div className="flex-1">
          <input autoComplete="off" type="text" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Ürün/Hizmet ara..." className="w-full px-3 py-2 border border-surface-200 rounded focus:ring-2 focus:ring-brand-600 bg-surface-0 text-text-primary" />
        </div></div>
        <div className="mt-4 overflow-x-auto">
          <table className="dz-wo-products w-full">
            <thead className="bg-surface-50"><tr>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300">Ürün/Hizmet</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300">Birim</th>
              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300">Fiyat</th>
              <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 dark:text-gray-300 w-16">Ekle</th>
            </tr></thead>
            <tbody id="productsContainer" className={rows.length ? "" : "hidden"}>{rows.map((p) => (
              <tr key={p.id} className="hover:bg-surface-100">
                <td className="px-4 py-3 text-sm text-text-primary">
                  <div>{p.name || "-"}</div>
                  {p.serviceCode && <div className="text-xs text-gray-500 dark:text-gray-400">{p.serviceCode}</div>}
                  {p.controlPeriodMonths ? <div className="text-xs text-purple-600 dark:text-purple-400 mt-0.5"><i className="material-icons text-[12px] align-middle">schedule</i> {p.controlPeriodMonths} ay</div> : null}
                </td>
                <td className="px-4 py-3 text-sm text-text-secondary">{p.department || "-"}</td>
                <td className="px-4 py-3 text-sm text-text-primary">
                  <div className="font-semibold">{formatMoney(p.price)}</div>
                  {p.hasMultiplePoints && !!p.extraPointPrice && <div className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">+{formatMoney(p.extraPointPrice)} / ek nokta</div>}
                </td>
                <td className="px-4 py-3 text-center"><div className="flex items-center justify-center gap-2">
                  <button type="button" onClick={() => onRemove(p)} className={`product-remove-btn-${p.id} inline-flex items-center justify-center w-7 h-7 bg-red-600 hover:bg-red-700 text-white rounded-full transition-colors`} title="Azalt" aria-label="Azalt"><span className="material-icons text-[16px]" aria-hidden="true">remove</span></button>
                  <span className={`product-count-${p.id} text-sm font-bold text-text-primary min-w-[20px] text-center`}>{counts.get(p.id) ?? 0}</span>
                  <button type="button" onClick={() => onPick(p)} data-product-id={p.id} className="inline-flex items-center justify-center w-7 h-7 bg-green-600 dark:bg-green-700 hover:bg-green-700 text-white rounded-full transition-colors" title="Ekle" aria-label="Ekle"><span className="material-icons text-[16px]" aria-hidden="true">add</span></button>
                </div></td>
              </tr>))}</tbody>
          </table>
        </div>
        <div id="productsEmpty" className={rows.length ? "hidden py-12 text-center" : "py-12 text-center"}>
          <svg className="mx-auto h-12 w-12 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
          <h3 className="mt-2 text-sm font-medium text-text-primary">Ürün bulunamadı</h3>
          <p className="mt-1 text-sm text-text-muted">Arama kriterlerinize uygun ürün bulunamadı.</p>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-surface-200 pt-3">
          <div className="text-sm text-text-secondary"><span id="productShowingText">{list.length} kayıttan {rows.length ? page * PER + 1 : 0} - {Math.min((page + 1) * PER, list.length)} arası gösteriliyor</span></div>
          <div className="flex items-center gap-2">
            <button type="button" id="productPrevPage" disabled={page === 0} onClick={() => setPage(page - 1)} className={nb}> Önceki </button>
            <div id="productPageNumbers" className="flex items-center gap-1">{total > 0 && Array.from({ length: ep - sp + 1 }, (_, n) => sp + n).map((i) => (
              <button key={i} type="button" onClick={() => setPage(i)} className={`px-3 py-1 border ${i === page ? "bg-blue-600 text-white border-blue-600" : "border-gray-300 dark:border-slate-500 bg-white dark:bg-gray-700 text-text-secondary hover:bg-surface-100"} rounded-md transition-colors text-sm`}>{i + 1}</button>))}</div>
            <button type="button" id="productNextPage" disabled={page >= total - 1} onClick={() => setPage(page + 1)} className={nb}> Sonraki </button>
          </div>
        </div>
      </div>
    </div>, document.body);
}

function OfferImport({ offers, loading, onClose, onPick }: { offers: Offers | "need-company"; loading: boolean; onClose: () => void; onPick: (o: Offers[number]) => void }) {
  const [q, setQ] = useState(""); const [per, setPer] = useState(10); const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ k: "no" | "date" | "items" | "total"; d: 1 | -1 }>({ k: "date", d: -1 });
  const list = offers === "need-company" ? [] : offers.filter((o) => !q || o.no.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")))
    .sort((a, b) => sort.d * (sort.k === "no" ? a.no.localeCompare(b.no) : sort.k === "date" ? a.offerDate.localeCompare(b.offerDate) : sort.k === "items" ? a.items.length - b.items.length : Number(a.total) - Number(b.total)));
  const pages = Math.max(1, Math.ceil(list.length / per)), cur = Math.min(page, pages);
  const th = (key: typeof sort.k, label: string, align = "text-left") => (
    <th onClick={() => setSort((s) => ({ k: key, d: s.k === key ? (s.d === 1 ? -1 : 1) : 1 }))} className={`cursor-pointer select-none px-3 py-2 ${align} text-[11px] font-semibold uppercase tracking-wider text-text-muted`}>
      {label} <span className="material-icons align-middle text-[14px] text-text-muted/60">{sort.k === key ? (sort.d === 1 ? "expand_less" : "expand_more") : "unfold_more"}</span></th>);
  return (
    <Overlay onClose={onClose} top="top-10" w="w-11/12 lg:w-4/5 xl:w-3/4">
      <Head title="Tekliften Aktar" icon="description" onClose={onClose} />
      {loading ? <div className="py-12 text-center"><p className="mt-2 text-sm text-text-muted">Teklifler yükleniyor...</p></div>
        : offers === "need-company" ? <div className="py-12 text-center"><i className="material-icons mb-2 text-4xl text-orange-600">warning</i><h3 className="text-sm font-medium text-text-primary">Önce firma seçin</h3><p className="mt-1 text-sm text-text-muted">Tekliften aktarım yapabilmek için önce firma seçmelisiniz.</p></div>
        : !offers.length ? <div className="py-12 text-center"><i className="material-icons mb-2 text-4xl text-text-muted">inbox</i><h3 className="text-sm font-medium text-text-primary">Onaylı teklif bulunamadı</h3><p className="mt-1 text-sm text-text-muted">Bu firmaya ait onaylanmış teklif bulunmuyor.</p></div>
        : <div className="mt-4">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1"><span className="material-icons absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-text-muted">search</span>
              <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Teklif no ara..." className="w-full rounded-lg border border-surface-200 bg-surface-0 py-2 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted" /></div>
            <div className="flex items-center gap-2 text-xs text-text-muted"><label>Sayfa boyutu:</label><select value={per} onChange={(e) => { setPer(Number(e.target.value)); setPage(1); }} className="rounded border border-surface-200 bg-surface-0 px-2 py-1 text-xs text-text-primary">{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select></div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-surface-200"><table className="min-w-full divide-y divide-surface-200">
            <thead className="bg-surface-100"><tr>{th("no", "Teklif No")}{th("date", "Tarih")}{th("items", "Kalem", "text-center")}{th("total", "Tutar", "text-right")}<th className="w-28 px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-text-muted">İşlem</th></tr></thead>
            <tbody className="divide-y divide-surface-200 bg-surface-0 text-sm text-text-primary">{list.slice((cur - 1) * per, cur * per).map((o) => (
              <tr key={o.id} className="hover:bg-surface-50"><td className="px-3 py-2 font-medium">{o.no}</td><td className="px-3 py-2">{formatDate(o.offerDate)}</td><td className="px-3 py-2 text-center">{o.items.length}</td>
                <td className="px-3 py-2 text-right">{formatMoney(o.total)}</td>
                <td className="px-3 py-2 text-right"><button type="button" onClick={() => onPick(o)} className="inline-flex items-center gap-1 rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700"><i className="material-icons text-[14px]">download</i>Aktar</button></td></tr>))}</tbody>
          </table></div>
          <div className="mt-3 flex flex-col gap-2 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between">
            <div>{list.length} teklif</div>
            <div className="flex items-center gap-1"><button type="button" disabled={cur <= 1} onClick={() => setPage(cur - 1)} className="rounded border border-surface-200 bg-surface-0 px-2 py-1 disabled:opacity-40"><i className="material-icons align-middle text-[16px]">chevron_left</i></button>
              <span className="px-2">{cur} / {pages}</span><button type="button" disabled={cur >= pages} onClick={() => setPage(cur + 1)} className="rounded border border-surface-200 bg-surface-0 px-2 py-1 disabled:opacity-40"><i className="material-icons align-middle text-[16px]">chevron_right</i></button></div>
          </div>
        </div>}
    </Overlay>
  );
}

function BranchModal({ companyId, onClose, onSaved }: { companyId: number; onClose: () => void; onSaved: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<Record<string, string[] | undefined>>({});
  const submit = (fd: FormData) => start(async () => {
    const r = await saveBranch(companyId, null, {}, fd);
    if (r.ok) { toast.success(r.message ?? "Şube eklendi."); onSaved(); } else { setErr(r.fieldErrors ?? {}); toast.error(r.error ?? "Kaydedilemedi."); }
  });
  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form action={submit} className="w-full max-w-md rounded-xl bg-surface-0 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-surface-200 p-5">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100"><span className="material-icons text-blue-600">add_business</span></div>
            <div><h3 className="text-base font-semibold text-text-primary">Yeni Kayıt</h3><p className="text-xs text-text-muted">Zorunlu alanları doldurun</p></div></div>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600"><span className="material-icons">close</span></button>
        </div>
        <div className="space-y-3 p-5">
          <div><label className={cn(lbl, "mb-1")}>Şube Adı <Req /></label><input name="name" autoFocus className={cn(inp, err.name && "border-red-500")} />{err.name && <p className="mt-1 text-xs text-red-600">{err.name[0]}</p>}</div>
          <div><label className={cn(lbl, "mb-1")}>Telefon</label><input name="phone" className={inp} /></div>
          <div><label className={cn(lbl, "mb-1")}>Adres</label><textarea name="address" rows={2} className={inp} /></div>
          <input type="hidden" name="isActive" value="1" />
        </div>
        <div className="flex items-center justify-end gap-2 px-5 pb-5">
          <button type="button" onClick={onClose} className="rounded-lg border border-surface-200 px-4 py-2 text-sm text-text-secondary hover:bg-surface-50">Vazgeç</button>
          <button type="submit" disabled={pending} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">{pending ? "Kaydediliyor…" : "Kaydet"}</button>
        </div>
      </form>
    </div>, document.body);
}

/** Orijinal #personnel-search (custom-select-wrapper): seçilenler listeden düşer, boşsa "Personel bulunamadı" */
function PersonnelSearch({ options, onPick, invalid, kilitNo }: { options: StaffOpt[]; onPick: (id: number) => void; invalid?: boolean; kilitNo?: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open]);
  const t = q.trim().toLocaleLowerCase("tr-TR");
  const list = t ? options.filter((o) => `${o.label} ${o.email ?? ""}`.toLocaleLowerCase("tr-TR").includes(t)) : options;
  return (<>
    <div ref={box} className="relative custom-select-wrapper">
      <label htmlFor="personnel-search" className="block text-sm font-medium text-text-secondary mb-2"> Muayene Personelleri <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span><span className="sr-only">(zorunlu)</span> </label>
      <input type="text" id="personnel-search" data-field="assigned_personnel" placeholder={kilitNo ? "Personel sözleşmeden sabit — değiştirilemez" : "Personel seçiniz..."} autoComplete="off" value={q} disabled={!!kilitNo}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        className={`w-full px-3 py-2 border border-surface-200${invalid ? " is-invalid" : ""} rounded bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-600 focus:border-brand-600${kilitNo ? " opacity-60 cursor-not-allowed bg-gray-100 dark:bg-gray-800" : ""}`} />
      <div id="personnel-dropdown" className={`${open ? "" : "hidden "}absolute z-50 w-full mt-1 bg-surface-0 border border-surface-200 rounded shadow-lg max-h-60 overflow-y-auto`}>
        <div id="personnel-options" className="py-1">
          {list.length === 0 ? <div className="px-4 py-2 text-sm text-text-muted">Personel bulunamadı</div> : list.map((o) => (
            <div key={o.value} onMouseDown={(e) => { e.preventDefault(); onPick(o.value); setQ(""); setOpen(false); }}
              className="px-4 py-2 cursor-pointer hover:bg-blue-50 dark:hover:bg-gray-700 transition-colors border-b border-gray-100 dark:border-gray-600 last:border-0 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-green-100 dark:bg-green-900 flex items-center justify-center text-green-600 dark:text-green-300 font-bold text-xs flex-shrink-0"> {o.label.charAt(0).toLocaleUpperCase("tr-TR")} </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-text-primary truncate">{o.label}</div>
                {o.email && <div className="text-[10px] text-text-muted">{o.email}</div>}
              </div>
            </div>))}
        </div>
        <div id="personnel-loading" className="hidden px-4 py-2 text-sm text-text-muted text-center"><span className="material-icons text-base animate-spin" aria-hidden="true">refresh</span> Yükleniyor... </div>
      </div>
    </div>
    {kilitNo && (
      <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300"><i className="material-icons text-[14px] mt-0.5">lock</i><span>Bu iş emri <strong>İSG Katip Sözleşmesi #{kilitNo}</strong> üzerinden açıldığı için personel ve sözleşme sabittir. Değiştirmek için sayfanın üstündeki bağlantıdan normal iş emri akışına dönün.</span></div>
    )}
  </>);
}

/** Orijinal #saveAsBtn (düzenleme): formu yeni iş emri olarak kaydeder */
function SaveAsBtn() {
  const { pending, data } = useFormStatus();
  const busy = pending && data?.get("_saveAs") === "1";
  return (
    <button type="submit" name="_saveAs" value="1" id="saveAsBtn" disabled={pending} className="px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white font-medium rounded-lg transition-colors flex items-center justify-center">
      {busy ? <><span className="material-icons animate-spin mr-1 text-[18px]">refresh</span> Kaydediliyor...</> : <><i className="material-icons mr-2 text-[18px]" aria-hidden="true">content_copy</i> Farklı Kaydet </>}
    </button>);
}

/** Orijinal #submitBtn: gönderilirken "Kaydediliyor..." */
function SubmitBtn({ label, edit }: { label: string; edit?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" id="submitBtn" disabled={pending} className={edit ? "px-8 py-3 bg-success-700 dark:bg-green-700 hover:opacity-90 text-white font-semibold rounded-lg transition-colors flex items-center justify-center text-base shadow-sm"
      : "px-8 py-3 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-lg transition-colors flex items-center text-base shadow-sm"}>
      {pending ? <><span className="material-icons animate-spin mr-1 text-[18px]">refresh</span> Kaydediliyor...</> : <><i className="material-icons mr-2" aria-hidden="true">save</i> {label} </>}
    </button>);
}
