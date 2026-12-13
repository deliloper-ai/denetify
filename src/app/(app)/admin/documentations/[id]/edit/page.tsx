import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { PageHeader } from "@/components/ui/page-header";
import { DocumentationForm } from "../../form";

export default async function Page({ params }: PageProps<"/admin/documentations/[id]/edit">) {
  const user = await requirePerm("documentations.update");
  const id = Number((await params).id);
  const [row] = await db.select({ d: schema.documentations, fileName: schema.files.originalName }).from(schema.documentations)
    .leftJoin(schema.files, eq(schema.files.id, schema.documentations.fileId))
    .where(and(eq(schema.documentations.id, id), eq(schema.documentations.tenantId, user.tenantId), isNull(schema.documentations.deletedAt)));
  if (!row) notFound();
  return (
    <>
      <PageHeader title="Dokümantasyonu düzenle" crumbs={[{ label: "Dokümantasyonlar", href: "/admin/documentations" }, { label: row.d.name, href: `/admin/documentations/${id}` }, { label: "Düzenle" }]} />
      <DocumentationForm doc={{ ...row.d, fileName: row.fileName }} />
    </>
  );
}
