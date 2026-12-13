"use client";

import Link from "next/link";
import { ActionForm, Field, SelectField, SubmitButton, TextAreaField, TextField, Toggle } from "@/components/ui/form";
import { saveDocumentation } from "./actions";
import { DOC_TYPES } from "./types";

type Doc = { id: number; name: string; type: string; description: string | null; isActive: boolean; fileName: string | null };

export function DocumentationForm({ doc }: { doc?: Doc }) {
  return (
    <ActionForm action={saveDocumentation.bind(null, doc?.id ?? null)} className="card max-w-2xl space-y-4 p-6">
      {(s) => (<>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField state={s} label="Ad" name="name" required defaultValue={doc?.name} wrapClass="sm:col-span-2" placeholder="Örn. TS EN 60204-1" />
          <SelectField state={s} label="Tip" name="type" required options={DOC_TYPES} placeholder="Seçiniz" defaultValue={doc?.type ?? ""} />
        </div>
        <TextAreaField state={s} label="Tanım" name="description" defaultValue={doc?.description ?? ""} />
        <Field label="Dosya" name="file" hint={doc?.fileName ? `Mevcut: ${doc.fileName} — yeni dosya seçerseniz değiştirilir.` : "PDF, Word vb. (en fazla 20 MB)"}>
          <input id="file" name="file" type="file" className="input py-1.5 file:mr-3 file:rounded file:border-0 file:bg-surface-2 file:px-2 file:text-xs" />
        </Field>
        <Toggle label="Aktif" name="isActive" defaultChecked={doc?.isActive ?? true} />
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Link href={doc ? `/admin/documentations/${doc.id}` : "/admin/documentations"} className="btn-secondary">Vazgeç</Link>
          <SubmitButton />
        </div>
      </>)}
    </ActionForm>
  );
}
