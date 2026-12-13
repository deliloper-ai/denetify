import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { aracJson } from "@/lib/vehicles";
import { localDate } from "@/lib/utils";

/* Araç QR'ı okutulunca: cihaz okutma sayfasıyla aynı menüsüz düzen */
async function bul(token: string) {
  const user = await requireUser();
  const [v] = await db.select().from(schema.vehicles).where(and(eq(schema.vehicles.scanToken, token), eq(schema.vehicles.tenantId, user.tenantId), isNull(schema.vehicles.deletedAt)));
  if (!v) notFound();
  return aracJson(v);
}
export async function generateMetadata({ params }: PageProps<"/vehicles/scan/[token]">) {
  const v = await bul((await params).token);
  return { title: { absolute: `${v.plate_number} — Araç Bilgileri` } };
}
export default async function Page({ params }: PageProps<"/vehicles/scan/[token]">) {
  const v = await bul((await params).token);
  const today = Date.parse(localDate());
  const vadeler = [["Muayene", v.next_inspection_date], ["Emisyon", v.next_emission_date], ["Trafik Sigortası", v.insurance_end_date], ["Kasko", v.kasko_end_date]] as const;
  return (
    <div className="bg-surface-50 min-h-screen">
      <div className="max-w-md mx-auto p-4 space-y-4">
        <div className="bg-surface-0 border border-surface-200 rounded-lg shadow-sm p-4 text-center">
          <i className="material-icons text-[48px] text-brand-600" aria-hidden="true">directions_car</i>
          <div className="text-xl font-black text-text-primary mt-2">{v.plate_number}</div>
          {(v.brand || v.model) && <div className="text-sm text-text-secondary">{[v.brand, v.model].filter(Boolean).join(" ")}</div>}
        </div>
        <div className="bg-surface-0 border border-surface-200 rounded-lg shadow-sm divide-y divide-surface-200">
          {vadeler.map(([l, d]) => {
            const g = d ? Math.ceil((Date.parse(d) - today) / 864e5) : null;
            const renk = g === null ? "text-text-muted" : g < 0 ? "text-red-600 dark:text-red-400 font-bold" : g <= 30 ? "text-orange-600 dark:text-orange-400 font-semibold" : "text-green-600 dark:text-green-400";
            return (
              <div key={l} className="flex items-center justify-between px-4 py-3 text-sm">
                <span className="font-medium text-text-primary">{l}</span>
                <span className="text-right"><span className="text-text-secondary">{d ? d.split("-").reverse().join(".") : "—"}</span> <span className={`text-xs ml-2 ${renk}`}>{g === null ? "" : g < 0 ? `${Math.abs(g)} gün geçti` : g === 0 ? "Bugün" : `${g} gün`}</span></span>
              </div>
            );
          })}
        </div>
        <div className="text-center text-xs text-gray-500 pt-4 dark:text-gray-400">Denetify</div>
      </div>
    </div>
  );
}
