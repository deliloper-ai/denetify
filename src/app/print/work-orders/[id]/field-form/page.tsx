import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { formatDate, formatDateTime } from "@/lib/utils";
import { PrintBar } from "../../../print-button";
import { loadWoPrint } from "../../load";

export const metadata = { title: "Saha Formu" };
export default async function Page({ params }: PageProps<"/print/work-orders/[id]/field-form">) {
  const user = await requirePerm("work_orders.view", "work_orders.view_own");
  const d = await loadWoPrint(user.tenantId, Number((await params).id));
  if (!d) notFound();
  return (<>
    <PrintBar title={`${d.w.no} — Saha Formu`} />
    <article className="mx-auto max-w-[210mm] bg-white p-[14mm] text-[11px] leading-relaxed text-neutral-900 shadow print:max-w-none print:p-0 print:shadow-none">
      <header className="mb-5 flex items-start justify-between border-b-2 border-neutral-800 pb-3">
        <div><div className="text-lg font-bold">{d.tenant}</div><div className="text-neutral-500">Saha Görev Formu</div></div>
        <div className="text-right"><div className="text-base font-bold">{d.w.no}</div><div>İş emri tarihi: {formatDate(d.w.openedOn)}</div></div>
      </header>
      <section className="mb-4 grid grid-cols-2 gap-4">
        <div><div className="font-semibold text-neutral-500">FİRMA</div><div className="font-bold">{d.company.tradeTitle || d.company.name}</div>{d.branch && <div>{d.branch}</div>}<div>{d.w.inspectionAddress}</div><div>{d.company.phone}</div></div>
        <div><div className="font-semibold text-neutral-500">PLAN</div><div>Başlangıç: {formatDateTime(d.w.startAt)}</div><div>Bitiş: {formatDateTime(d.w.endAt)}</div>
          <div>Personel: {d.staff.map((s) => s.name + (s.contractNo ? ` (${s.contractNo})` : "")).join(", ")}</div></div>
      </section>
      <table className="mb-6 w-full border-collapse">
        <thead><tr className="bg-neutral-800 text-white">{["#", "Hizmet", "Adet", "Ek Nokta", "Seri No / Konum", "Sonuç", "Not"].map((h) => <th key={h} className="px-2 py-1.5 text-left">{h}</th>)}</tr></thead>
        <tbody>{d.items.flatMap((it, i) => Array.from({ length: it.quantity }, (_, k) => (
          <tr key={`${it.id}-${k}`} className="h-8 border-b border-neutral-300"><td className="px-2">{i + 1}.{k + 1}</td><td className="px-2">{it.name}{it.isAccredited ? " (AK)" : ""}</td><td className="px-2">1</td><td className="px-2">{it.extraPoints || ""}</td>
            <td className="w-[25%] px-2" /><td className="w-[12%] px-2" /><td className="w-[18%] px-2" /></tr>)))}</tbody>
      </table>
      {d.w.notes && <p className="mb-6"><b>Notlar:</b> {d.w.notes}</p>}
      <div className="grid grid-cols-2 gap-10 pt-8 text-center"><div className="border-t border-neutral-500 pt-1">Muayene Personeli</div><div className="border-t border-neutral-500 pt-1">Firma Yetkilisi</div></div>
    </article>
  </>);
}
