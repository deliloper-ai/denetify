"use client";

import { ActionForm, SelectField, SubmitButton, TextField } from "@/components/ui/form";
import { localDate } from "@/lib/utils";
import { uploadExternalPdf } from "../../actions";

export function ExternalPdfForm({ id, approvers, mustApprove }: { id: number; approvers: { value: number; label: string }[]; mustApprove: boolean }) {
  return (
    <ActionForm action={uploadExternalPdf.bind(null, id)} className="card max-w-2xl space-y-4 p-6">
      {(s) => (<>
        <div><label className="label" htmlFor="pdf">PDF <span className="text-danger">*</span></label><input id="pdf" name="pdf" type="file" accept="application/pdf" className="input py-1.5" />{s.fieldErrors?.pdf && <p className="mt-1 text-xs text-danger">{s.fieldErrors.pdf[0]}</p>}</div>
        <SelectField state={s} label="Sonuç" name="result" required placeholder="Seçiniz" options={[{ value: "suitable", label: "Uygun" }, { value: "conditional", label: "Minör (şartlı uygun)" }, { value: "unsuitable", label: "Majör (uygun değil)" }]} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField state={s} label="Muayene tarihi ve saati" name="inspectionAt" type="datetime-local" required defaultValue={`${localDate()}T09:00`} />
          <TextField state={s} label="Gelecek muayene" name="nextInspectionDate" type="date" required defaultValue={localDate(new Date(), 365)} />
        </div>
        <SelectField state={s} label="Onaylayacak kullanıcı" name="approverUserId" placeholder="Yok" options={approvers} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requireApproval" defaultChecked={mustApprove} disabled={mustApprove} />Onay istensin{mustApprove && " (yetkiniz gereği zorunlu)"}</label>
        <div className="flex justify-end"><SubmitButton>Yükle ve Tamamla</SubmitButton></div>
      </>)}
    </ActionForm>
  );
}
