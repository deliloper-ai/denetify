"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Toaster as Sonner, toast } from "sonner";

const FLASH = "flash";

/** Sunucudan yönlendirme öncesi bırakılan "flash" çerezini okuyup bildirim gösterir */
function FlashReader() {
  const pathname = usePathname(), sp = useSearchParams();
  useEffect(() => {
    const m = document.cookie.split("; ").find((c) => c.startsWith(`${FLASH}=`));
    if (!m) return;
    document.cookie = `${FLASH}=; path=/; max-age=0`;
    try {
      const { type, message } = JSON.parse(((v) => (v.startsWith("%") ? decodeURIComponent(v) : v))(decodeURIComponent(m.slice(FLASH.length + 1)))) as { type: "success" | "error" | "info" | "warning"; message: string };
      toast[type](message);
    } catch { /* bozuk çerez */ } // Next cookies().set değeri ayrıca kodlar: iki kez çözülür
  }, [pathname, sp]);
  return null;
}

export function Toaster() {
  return (
    <>
      <Sonner position="top-right" richColors closeButton expand={false} duration={4000} theme="system"
        toastOptions={{ classNames: { toast: "!rounded-xl !shadow-lg !border", title: "!text-sm !font-medium", description: "!text-xs" } }} />
      <FlashReader />
    </>
  );
}
