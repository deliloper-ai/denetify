import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { QrCode } from "lucide-react";
import { db, schema } from "@/db";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Karekod" };

/** Ekipman üzerindeki karekod: tanımlıysa güncel rapora yönlendirir */
export default async function Page({ params }: PageProps<"/scan/[code]">) {
  const code = decodeURIComponent((await params).code).toUpperCase();
  const [l] = await db.select().from(schema.labels).where(eq(schema.labels.code, code));
  if (l?.status === "assigned" && l.reportId) {
    const [r] = await db.select({ token: schema.reports.publicToken, status: schema.reports.status, deletedAt: schema.reports.deletedAt }).from(schema.reports).where(eq(schema.reports.id, l.reportId));
    if (r && !r.deletedAt && r.status === "completed") redirect(`/r/${r.token}`);
  }
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div className="card max-w-sm p-6">
        <QrCode className="mx-auto mb-3 size-10 text-brand" />
        <div className="mb-1 text-sm font-semibold text-brand">{BRAND.name}</div>
        <h1 className="font-mono text-lg font-semibold">{code}</h1>
        <p className="mt-2 text-sm text-muted">
          {!l ? "Bu karekod sistemde kayıtlı değil." : l.status === "cancelled" ? "Bu etiket iptal edilmiştir." : l.status === "empty" ? "Bu etikete henüz bir rapor tanımlanmamış." : "Bu ekipmanın raporu henüz tamamlanmadı."}
        </p>
      </div>
    </main>
  );
}
