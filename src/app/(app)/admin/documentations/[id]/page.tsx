import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Download, Pencil } from "lucide-react";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { DeleteButton } from "@/components/ui/form";
import { StatusBadge } from "@/components/ui/table";
import { History } from "@/components/history";
import { deleteDocumentation } from "../actions";
import { docTypeLabel } from "../types";

export default async function Page({ params, searchParams }: PageProps<"/admin/documentations/[id]">) {
  const user = await requirePerm("documentations.view");
  const id = Number((await params).id);
  const tab = String((await searchParams).tab ?? "general");
  const [row] = await db.select({ d: schema.documentations, file: schema.files }).from(schema.documentations)
    .leftJoin(schema.files, eq(schema.files.id, schema.documentations.fileId))
    .where(and(eq(schema.documentations.id, id), eq(schema.documentations.tenantId, user.tenantId), isNull(schema.documentations.deletedAt)));
  if (!row) notFound();
  const { d, file } = row;
  const products = await db.select({ id: schema.products.id, name: schema.products.serviceName }).from(schema.productDocumentations)
    .innerJoin(schema.products, eq(schema.products.id, schema.productDocumentations.productId))
    .where(eq(schema.productDocumentations.documentationId, id));
  return (
    <>
      <PageHeader title={d.name} description={docTypeLabel(d.type)} crumbs={[{ label: "Dokümantasyonlar", href: "/admin/documentations" }, { label: d.name }]}
        actions={<>
          <StatusBadge active={d.isActive} />
          {file && user.can("documentations.download") && <a href={`/files/${file.id}`} className="btn-secondary"><Download className="size-4" />İndir</a>}
          {user.can("documentations.update") && <Link href={`/admin/documentations/${id}/edit`} className="btn-secondary"><Pencil className="size-4" />Düzenle</Link>}
          {user.can("documentations.delete") && <DeleteButton action={deleteDocumentation.bind(null, id)} />}
        </>} />
      <Tabs tabs={[{ key: "general", label: "Bilgiler" }, { key: "history", label: "İşlem Geçmişi" }]} active={tab} base={`/admin/documentations/${id}`} />
      {tab === "general" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <dl className="card grid gap-4 p-6 lg:col-span-2">
            <div><dt className="text-xs text-muted">Tanım</dt><dd className="mt-0.5 whitespace-pre-line text-sm">{d.description || "—"}</dd></div>
            <div><dt className="text-xs text-muted">Dosya</dt><dd className="mt-0.5 text-sm">{file ? `${file.originalName} (${Math.ceil((file.size ?? 0) / 1024)} KB)` : "—"}</dd></div>
            <div><dt className="text-xs text-muted">Oluşturulma</dt><dd className="mt-0.5 text-sm">{formatDate(d.createdAt)}</dd></div>
            {file?.mime === "application/pdf" && <iframe src={`/files/${file.id}?inline=1`} className="h-[600px] w-full rounded-lg border border-border" title="Önizleme" />}
          </dl>
          <div className="card p-6">
            <h2 className="mb-2 text-sm font-semibold">Bağlı hizmetler</h2>
            {products.length === 0 ? <p className="text-sm text-muted">Bağlı hizmet yok.</p> :
              <ul className="space-y-1 text-sm">{products.map((p) => <li key={p.id}><Link href={`/admin/products/${p.id}`} className="hover:text-brand">{p.name}</Link></li>)}</ul>}
          </div>
        </div>
      )}
      {tab === "history" && <History tenantId={user.tenantId} entityType="documentation" entityId={id} />}
    </>
  );
}
