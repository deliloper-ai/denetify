"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { ActionForm, SubmitButton, TextField } from "@/components/ui/form";
import { sendOffer } from "../actions";

export function SendDialog({ id, defaultRecipients, defaultSubject }: { id: number; defaultRecipients: string; defaultSubject: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="inline-flex items-center rounded-md border border-surface-200 bg-surface-0 px-4 py-2 text-sm font-medium text-text-secondary shadow-sm hover:bg-surface-50" onClick={() => setOpen(true)}><span className="material-icons mr-2 text-[16px]">mail</span>Mail Gönder</button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setOpen(false)}>
          <div className="card w-full max-w-lg p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold">Teklif Mail Gönder</h2>
              <button onClick={() => setOpen(false)} className="text-muted"><X className="size-4" /></button>
            </div>
            <ActionForm action={sendOffer.bind(null, id)} className="space-y-4">
              {(s) => (<>
                <TextField state={s} label="Alıcılar" name="recipients" required defaultValue={defaultRecipients} hint="Birden çok adresi virgülle ayırın." />
                <TextField state={s} label="Konu" name="subject" required defaultValue={defaultSubject} />
                <p className="text-xs text-muted">E-posta, teklif taslağındaki metinle gönderilir. Müşteri bağlantıdan teklifi açıp online onaylayabilir. Açılma ve tıklamalar izlenir.</p>
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Kapat</button>
                  <SubmitButton>Gönder</SubmitButton>
                </div>
              </>)}
            </ActionForm>
          </div>
        </div>
      )}
    </>
  );
}
