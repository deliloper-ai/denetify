"use client";

import { useState } from "react";
import { ActionForm, SubmitButton, TextAreaField, TextField } from "@/components/ui/form";
import { respondOffer } from "../actions";

export function Respond({ token }: { token: string }) {
  const [mode, setMode] = useState<"approved" | "rejected" | null>(null);
  if (!mode) return (
    <div className="flex flex-wrap gap-2">
      <button onClick={() => setMode("approved")} className="btn bg-success text-white hover:opacity-90">Teklifi Onayla</button>
      <button onClick={() => setMode("rejected")} className="btn-secondary text-danger">Reddet</button>
    </div>
  );
  return (
    <ActionForm action={respondOffer.bind(null, token, mode)} className="space-y-3">
      {(s) => s.ok ? null : (<>
        <TextField state={s} label="Adınız soyadınız" name="name" required />
        <TextAreaField state={s} label={mode === "rejected" ? "Ret gerekçesi" : "Not (isteğe bağlı)"} name="note" required={mode === "rejected"} />
        <div className="flex gap-2">
          <SubmitButton className={mode === "approved" ? "bg-success" : "bg-danger"}>{mode === "approved" ? "Onayı gönder" : "Reddi gönder"}</SubmitButton>
          <button type="button" onClick={() => setMode(null)} className="btn-ghost">Vazgeç</button>
        </div>
      </>)}
    </ActionForm>
  );
}
