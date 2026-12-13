import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { CheckCircle2, Printer, XCircle } from "lucide-react";
import { db, schema } from "@/db";
import { loadOffer } from "@/lib/offers";
import { auditOnce as audit } from "@/lib/audit";
import { fillVars } from "@/lib/html";
import { formatDate, formatDateTime } from "@/lib/utils";
import { OfferDocument } from "@/components/offers/offer-document";
import { Respond } from "./respond";

export const metadata = { title: "Fiyat Teklifi", robots: { index: false } };

export default async function Page({ params, searchParams }: PageProps<"/o/[token]">) {
  const { token } = await params;
  const d = (await searchParams).d;
  const data = await loadOffer({ token });
  if (!data) notFound();
  const { offer: o } = data;
  // müşteri etkileşimi: e-postadaki bağlantı (d=takip kodu) ve görüntüleme
  if (typeof d === "string") {
    const [disp] = await db.select({ id: schema.emailDispatches.id }).from(schema.emailDispatches)
      .where(and(eq(schema.emailDispatches.trackingToken, d), eq(schema.emailDispatches.entityId, o.id)));
    if (disp) await audit({ tenantId: o.tenantId, entityType: "offer", entityId: o.id, action: "link_clicked", actorType: "customer", meta: { dispatchId: disp.id } });
  }
  await audit({ tenantId: o.tenantId, entityType: "offer", entityId: o.id, action: "viewed", actorType: "customer" });
  const decided = o.status === "approved" || o.status === "rejected";
  const intro = data.template?.customerResponseHtml ? fillVars(data.template.customerResponseHtml, { firma_adi: data.company.name, teklif_no: o.no }) : "";
  return (
    <main className="min-h-screen bg-neutral-200 py-6 dark:bg-neutral-900">
      <div className="mx-auto mb-4 max-w-[210mm] space-y-3 px-4">
        <div className="card p-5">
          <div className="mb-1 text-xs text-muted">{data.tenant.name}</div>
          <h1 className="text-lg font-semibold">{o.no} numaralı fiyat teklifi</h1>
          <p className="text-sm text-muted">Geçerlilik: {formatDate(o.validUntil)}</p>
          {intro && <div className="rich mt-3 text-sm" dangerouslySetInnerHTML={{ __html: intro }} />}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {decided ? (
              <p className={`flex items-center gap-2 text-sm font-medium ${o.status === "approved" ? "text-success" : "text-danger"}`}>
                {o.status === "approved" ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}
                Bu teklif {formatDateTime(o.decidedAt)} tarihinde {o.status === "approved" ? "onaylandı" : "reddedildi"}.
              </p>
            ) : <Respond token={token} />}
            <a href={`/o/${token}/print`} target="_blank" className="btn-secondary ml-auto"><Printer className="size-4" />PDF indir</a>
          </div>
        </div>
      </div>
      <div className="overflow-x-auto px-4"><OfferDocument data={data} /></div>
    </main>
  );
}
