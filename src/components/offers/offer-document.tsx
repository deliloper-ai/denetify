import { fillVars } from "@/lib/html";
import type { LoadedOffer } from "@/lib/offers";
import { formatDate, formatMoney } from "@/lib/utils";

/** Teklif belgesi: ön yazı + kalem tablosu + toplamlar + şartlar. Yazdırılabilir (A4). */
export function OfferDocument({ data }: { data: LoadedOffer }) {
  const { offer, company, branch, template, items, totals, tenant } = data;
  const vars = {
    yetkili_kisi: data.contactName ?? "Yetkili", hazirlayan: data.preparerName ?? "", teklif_no: offer.no, firma_adi: company.name,
    teklif_tarihi: formatDate(offer.offerDate), gecerlilik_tarihi: formatDate(offer.validUntil),
  };
  return (
    <article className="offer-doc mx-auto max-w-[210mm] bg-white p-[14mm] text-[11px] leading-relaxed text-neutral-900 shadow print:max-w-none print:p-0 print:shadow-none">
      <header className="mb-6 flex items-start justify-between border-b-2 border-neutral-800 pb-3">
        <div>
          <div className="text-lg font-bold">{tenant.name}</div>
          <div className="text-neutral-500">Periyodik Kontrol ve Muayene Hizmetleri</div>
        </div>
        <div className="text-right">
          <div className="text-base font-bold">FİYAT TEKLİFİ</div>
          <div>No: <b>{offer.no}</b></div>
          <div>Tarih: {formatDate(offer.offerDate)}</div>
          <div>Geçerlilik: {formatDate(offer.validUntil)}</div>
        </div>
      </header>
      <section className="mb-5 grid grid-cols-2 gap-4">
        <div>
          <div className="font-semibold text-neutral-500">SAYIN</div>
          <div className="font-bold">{company.tradeTitle || company.name}</div>
          {branch && <div>{branch.name}</div>}
          <div>{(branch?.address ?? company.address)} {branch?.district ?? company.district} / {branch?.city ?? company.city}</div>
          {data.contactName && <div>İlgili: {data.contactName}{data.contactTitle ? ` (${data.contactTitle})` : ""}</div>}
        </div>
        <div className="text-right">
          <div className="font-semibold text-neutral-500">HAZIRLAYAN</div>
          <div>{data.preparerName}</div>
          {data.preparerPhone && <div>{data.preparerPhone}</div>}
        </div>
      </section>
      {template?.coverLetterHtml && <section className="rich mb-6" dangerouslySetInnerHTML={{ __html: fillVars(template.coverLetterHtml, vars) }} />}
      <table className="mb-4 w-full border-collapse">
        <thead>
          <tr className="bg-neutral-800 text-left text-white">
            <th className="p-1.5">#</th><th className="p-1.5">Hizmet</th><th className="p-1.5">Periyot</th><th className="p-1.5 text-right">Adet</th>
            <th className="p-1.5 text-right">Ek nokta</th><th className="p-1.5 text-right">Birim fiyat</th>{offer.showVat && <th className="p-1.5 text-right">KDV</th>}<th className="p-1.5 text-right">Tutar</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i, n) => (
            <tr key={i.id} className="border-b border-neutral-200">
              <td className="p-1.5">{n + 1}</td>
              <td className="p-1.5">{i.name}{i.isAccredited && <span className="ml-1 rounded bg-neutral-200 px-1 text-[9px] font-bold">AK</span>}</td>
              <td className="p-1.5">{i.periodMonths ? `${i.periodMonths} ay` : "—"}</td>
              <td className="p-1.5 text-right">{i.quantity}</td>
              <td className="p-1.5 text-right">{i.extraPoints ? `${i.extraPoints} × ${formatMoney(i.extraPointPrice)}` : "—"}</td>
              <td className="p-1.5 text-right">{formatMoney(i.unitPrice)}</td>
              {offer.showVat && <td className="p-1.5 text-right">%{Number(i.taxRate)}</td>}
              <td className="p-1.5 text-right font-medium">{formatMoney(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mb-6 flex justify-end">
        <table className="w-72">
          <tbody>
            <tr><td className="p-1">Ara toplam</td><td className="p-1 text-right">{formatMoney(totals.gross)}</td></tr>
            {totals.discount > 0 && <tr><td className="p-1">İskonto</td><td className="p-1 text-right">−{formatMoney(totals.discount)}</td></tr>}
            {totals.transport > 0 && <tr><td className="p-1">Yol bedeli</td><td className="p-1 text-right">{formatMoney(totals.transport)}</td></tr>}
            <tr className="font-semibold"><td className="p-1">KDV hariç toplam</td><td className="p-1 text-right">{formatMoney(totals.subtotal)}</td></tr>
            {offer.showVat && totals.vatBreakdown.map((v) => <tr key={v.rate}><td className="p-1">KDV (%{v.rate})</td><td className="p-1 text-right">{formatMoney(v.amount)}</td></tr>)}
            {offer.showVat
              ? <tr className="border-t-2 border-neutral-800 text-sm font-bold"><td className="p-1">GENEL TOPLAM</td><td className="p-1 text-right">{formatMoney(totals.total)}</td></tr>
              : <tr><td colSpan={2} className="p-1 text-right text-neutral-500">Fiyatlara KDV dahil değildir.</td></tr>}
          </tbody>
        </table>
      </div>
      {offer.notes && <section className="mb-4 whitespace-pre-line"><b>Notlar:</b> {offer.notes}</section>}
      {template?.termsHtml && <section className="rich" dangerouslySetInnerHTML={{ __html: fillVars(template.termsHtml, vars) }} />}
    </article>
  );
}
