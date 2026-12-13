"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";
import { kur } from "@/components/islak-imza/aranabilir";
import { islakImzaYukle } from "@/components/islak-imza/panel";

type Onay = { title: string; message: string; type?: string; confirmText?: string; cancelText?: string; onConfirm?: () => void };
type Pencere = Window & { toastr?: unknown; confirmDialog?: (o: Onay) => void; duzlemAranabilirSecim?: unknown };

/* Orijinal sayfa vanilla islak-imza.js ile çalışıyor; onun beklediği küreseller (toastr, confirmDialog,
   duzlemAranabilirSecim) burada uygulamanın bileşenlerine bağlanır. */
export function IslakImza({ html }: { html: string }) {
  const [onay, setOnay] = useState<Onay | null>(null);
  useEffect(() => {
    const w = window as Pencere;
    w.toastr ??= { success: (m: string) => toast.success(m), error: (m: string) => toast.error(m), info: (m: string) => toast(m), warning: (m: string) => toast.warning(m) };
    w.confirmDialog = (o) => setOnay(o);
    w.duzlemAranabilirSecim = { kur };
    islakImzaYukle();
  }, []);
  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />
      <AlertDialog open={!!onay} tone={onay?.type === "danger" ? "danger" : "warning"} title={onay?.title ?? ""} text={onay?.message ?? ""} ok={onay?.confirmText ?? "Tamam"} cancel={onay?.cancelText ?? "İptal"}
        onOk={() => { const f = onay?.onConfirm; setOnay(null); f?.(); }} onCancel={() => setOnay(null)} />
    </>
  );
}
