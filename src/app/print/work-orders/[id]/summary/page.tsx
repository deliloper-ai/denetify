import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { REPORT_RESULT } from "@/lib/report-status";
import { formatDate } from "@/lib/utils";
import { PrintBar } from "../../../print-button";
import { loadWoPrint } from "../../load";

export const metadata = { title: "İş Emri Özeti" };
export default async function Page({ params }: PageProps<"/print/work-orders/[id]/summary">) {
  const user = await requirePerm("work_orders.view", "work_orders.view_own");
  const d = await loadWoPrint(user.tenantId, Number((await params).id));
  if (!d) notFound();
  const c = (k: string) => d.reports.filter((r) => r.result === k).length;
  return (<>
    <PrintBar title={`${d.w.no} — Özet`} />
    <article className="mx-auto max-w-[210mm] bg-white p-[14mm] text-[11px] leading-relaxed text-neutral-900 shadow print:max-w-none print:p-0 print:shadow-none">
      <header className="mb-5 flex items-start justify-between border-b-2 border-neutral-800 pb-3">
        <div><div className="text-lg font-bold">{d.tenant}</div><div className="text-neutral-500">Muayene Sonuçları Özeti</div></div>
        <div className="text-right"><div className="text-base font-bold">{d.w.no}</div><div>Tarih: {formatDate(d.w.openedOn)}</div></div>
      </header>
      <section className="mb-4"><div className="font-bold">{d.company.tradeTitle || d.company.name}</div>{d.branch && <div>{d.branch}</div>}<div>{d.w.inspectionAddress}</div>
        <div className="mt-1">Personel: {d.staff.map((s) => s.name).join(", ") || "—"}</div></section>
      <section className="mb-4 grid grid-cols-4 gap-2 text-center">
        {[["Toplam", d.reports.length], ["Uygun", c("suitable")], ["Şartlı uygun", c("conditional")], ["Uygun değil", c("unsuitable")]].map(([k, v]) => (
          <div key={k} className="rounded border border-neutral-300 p-2"><div className="text-lg font-bold">{v}</div><div className="text-neutral-500">{k}</div></div>))}
      </section>
      <table className="w-full border-collapse">
        <thead><tr className="bg-neutral-800 text-white">{["#", "Rapor No", "Hizmet", "Seri No / Konum", "Sonuç", "Sonraki Muayene"].map((h) => <th key={h} className="px-2 py-1.5 text-left">{h}</th>)}</tr></thead>
        <tbody>{d.reports.map((r, i) => (
          <tr key={r.no} className="border-b border-neutral-200"><td className="px-2 py-1">{i + 1}</td><td className="px-2 py-1 font-mono">{r.no}</td><td className="px-2 py-1">{r.service}</td>
            <td className="px-2 py-1">{[r.serial, r.location].filter(Boolean).join(" / ") || "—"}</td>
            <td className="px-2 py-1">{REPORT_RESULT[(r.result ?? "pending") as keyof typeof REPORT_RESULT]?.label ?? "—"}</td><td className="px-2 py-1">{formatDate(r.next)}</td></tr>))}</tbody>
      </table>
    </article>
  </>);
}
