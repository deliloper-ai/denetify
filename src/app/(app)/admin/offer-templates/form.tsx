"use client";

import Link from "next/link";
import { useState } from "react";
import { Paperclip, X } from "lucide-react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { RichText } from "@/components/ui/rich-text";
import { DOC_VARS, EMAIL_VARS, RESPONSE_VARS } from "@/lib/offer-vars";
import { cn } from "@/lib/utils";
import { saveOfferTemplate } from "./actions";

type Tpl = { id: number; name: string; coverLetterHtml: string; termsHtml: string; emailHtml: string; signatureHtml: string; customerResponseHtml: string };
type Att = { id: number; name: string };

const SECTIONS = [
  { key: "coverLetterHtml", label: "Ön Yazı", vars: DOC_VARS, hint: "Teklif PDF'inin ilk sayfası" },
  { key: "termsHtml", label: "Şartlar ve Sözleşme", vars: DOC_VARS, hint: "Kalem tablosundan sonra basılır" },
  { key: "emailHtml", label: "E-posta Taslağı", vars: EMAIL_VARS, hint: "Teklif gönderilirken e-posta gövdesi" },
  { key: "signatureHtml", label: "İmza", vars: [], hint: "E-postanın sonuna eklenir ({eposta_imzasi})" },
  { key: "customerResponseHtml", label: "Müşteri Yanıtı", vars: RESPONSE_VARS, hint: "Müşterinin onay/ret sayfasında gösterilen metin" },
] as const;

/** kopya: orijinal /save-as — aynı içerikle yeni taslak oluşturur */
export function OfferTemplateForm({ tpl, attachments = [], kopya = false }: { tpl?: Tpl; attachments?: Att[]; kopya?: boolean }) {
  const [tab, setTab] = useState<string>(SECTIONS[0].key);
  const [kept, setKept] = useState(attachments);
  return (
    <ActionForm action={saveOfferTemplate.bind(null, kopya ? null : tpl?.id ?? null)} className="space-y-4">
      {(s) => (<>
        {kopya && <input type="hidden" name="_kip" value="save-as" />}
        <div className="card p-5"><TextField state={s} label="Taslak adı" name="name" required defaultValue={tpl?.name} wrapClass="max-w-md" /></div>
        <div className="card">
          <div className="flex gap-1 overflow-x-auto border-b border-border px-3">
            {SECTIONS.map((x) => (
              <button key={x.key} type="button" onClick={() => setTab(x.key)}
                className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap", tab === x.key ? "border-brand text-brand font-medium" : "border-transparent text-muted")}>{x.label}</button>
            ))}
            <button type="button" onClick={() => setTab("attachments")}
              className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm", tab === "attachments" ? "border-brand text-brand font-medium" : "border-transparent text-muted")}>Ek Belgeler</button>
          </div>
          <div className="p-5">
            {SECTIONS.map((x) => (
              <div key={x.key} className={tab === x.key ? "block" : "hidden"}>
                <p className="mb-2 text-xs text-muted">{x.hint}</p>
                <RichText name={x.key} defaultValue={tpl?.[x.key] ?? ""} variables={[...x.vars]} minHeight={280} />
              </div>
            ))}
            <div className={tab === "attachments" ? "block space-y-3" : "hidden"}>
              <p className="text-xs text-muted">Teklif e-postasına otomatik eklenen belgeler (ör. akreditasyon sertifikası).</p>
              {kept.map((a) => (
                <div key={a.id} className="flex items-center gap-2 text-sm">
                  <input type="hidden" name="keepAttachments" value={a.id} />
                  <Paperclip className="size-4 text-muted" /><a href={`/files/${a.id}`} className="hover:text-brand">{a.name}</a>
                  <button type="button" onClick={() => setKept((k) => k.filter((x) => x.id !== a.id))} className="text-danger"><X className="size-4" /></button>
                </div>
              ))}
              <input name="attachments" type="file" multiple className="input py-1.5" />
            </div>
          </div>
        </div>
        <div className="card flex justify-end gap-2 p-4">
          <Link href="/admin/offer-templates" className="btn-secondary">Vazgeç</Link>
          <SubmitButton />
        </div>
      </>)}
    </ActionForm>
  );
}
