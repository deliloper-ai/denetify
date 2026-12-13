import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { cihazGetir, TIP_ETIKET } from "@/lib/devices";
import { localDate } from "@/lib/utils";

/* Orijinal /devices/scan/{token}: menüsüz tek sayfa (body: bg-surface-50 min-h-screen), başlık "{ad} — Cihaz Bilgileri".
   Periyotsuz cihaz görünümü orijinalden birebir; periyot kartları orijinalde görülemediği için aynı dille kuruldu. */
async function bul(token: string) {
  const user = await requireUser();
  const [r] = await db.select({ id: schema.devices.id }).from(schema.devices).where(and(eq(schema.devices.scanToken, token), eq(schema.devices.tenantId, user.tenantId), isNull(schema.devices.deletedAt)));
  const d = r ? await cihazGetir(user, r.id) : null;
  if (!d) notFound();
  return { user, d };
}

export async function generateMetadata({ params }: PageProps<"/devices/scan/[token]">) {
  const { d } = await bul((await params).token);
  return { title: { absolute: `${d.name} — Cihaz Bilgileri` } };
}

export default async function Page({ params }: PageProps<"/devices/scan/[token]">) {
  const { user, d } = await bul((await params).token);
  const today = Date.parse(localDate());
  const aktif = d.schedules.filter((s) => s.is_active);
  return (
    <div className="bg-surface-50 min-h-screen">
      <div className="max-w-md mx-auto p-4 space-y-4">
        <div className="bg-surface-0 border border-surface-200 rounded-lg shadow-sm p-4 text-center">
          <i className="material-icons text-[48px] text-brand-600" aria-hidden="true">precision_manufacturing</i>
          <div className="text-xl font-black text-text-primary mt-2">{d.name}</div>
          {(d.manufacturer || d.model) && <div className="text-sm text-text-secondary">{[d.manufacturer, d.model].filter(Boolean).join(" ")}</div>}
          {d.serial_number && <div className="text-xs text-text-muted mt-1 font-mono">SN: {d.serial_number}</div>}
        </div>
        {aktif.length === 0 ? (
          <div className="bg-surface-0 border border-surface-200 rounded-lg shadow-sm p-6 text-center">
            <i className="material-icons text-gray-500 text-[40px] dark:text-gray-400" aria-hidden="true">event_busy</i>
            <p className="text-sm text-text-muted mt-2">Bu cihaz için tanımlı periyot yok.</p>
          </div>
        ) : aktif.map((s) => {
          const g = s.next_date ? Math.ceil((Date.parse(s.next_date) - today) / 864e5) : null;
          const renk = g === null ? "text-text-muted" : g < 0 ? "text-red-600 dark:text-red-400 font-bold" : g <= 7 ? "text-orange-600 dark:text-orange-400 font-semibold" : "text-green-600 dark:text-green-400";
          const yazi = g === null ? "—" : g < 0 ? `${Math.abs(g)} gün gecikmiş` : g === 0 ? "Bugün" : `${g} gün`;
          return (
            <div key={s.type} className="bg-surface-0 border border-surface-200 rounded-lg shadow-sm p-4">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-text-primary">{TIP_ETIKET[s.type]}</div>
                <span className={`text-xs ${renk}`}>{yazi}</span>
              </div>
              <div className="mt-1 text-xs text-text-muted">Son: {s.last_date ? s.last_date.split("-").reverse().join(".") : "—"} · Vade: {s.next_date ? s.next_date.split("-").reverse().join(".") : "—"}</div>
              {user.can("devices.maintenance") && <Link href={`/admin/devices/${d.id}/maintenance/create?schedule_id=${s.id}`} className="mt-3 inline-flex items-center gap-1 text-brand-600 hover:text-blue-700 text-sm dark:text-brand-400"> <i className="material-icons text-[16px]" aria-hidden="true">add_task</i> Kayıt Ekle </Link>}
            </div>
          );
        })}
        <div className="text-center text-xs text-gray-500 pt-4 dark:text-gray-400">Denetify</div>
      </div>
    </div>
  );
}
