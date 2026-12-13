import "server-only";
import { getCurrentUser } from "@/lib/auth/session";
import { labelRows, labelsHtml, qrCodesHtml, qrFor } from "@/lib/label-pdf";
import { appUrl } from "@/lib/mail";
import { htmlToPdf } from "@/lib/pdf";

const stamp = () => {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Istanbul" })), p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

/** Orijinal SSE akışı: start → progress (QR'lar) → PDF → done{pdf: base64, filename} */
export async function labelStream(req: Request, kind: "etiket" | "karekod") {
  const user = await getCurrentUser();
  const perm = kind === "etiket" ? "reports.labels" : "reports.qr_codes";
  if (!user || !user.can(perm)) return new Response("Yetkisiz", { status: 403 });
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").map(Number).filter((n) => n > 0).slice(0, 500);
  const base = appUrl(req.headers.get("host"));
  const enc = new TextEncoder();
  const word = kind === "etiket" ? ["etiketler", "QR kodlar", "Etiketler"] : ["karekodlar", "Karekodlar", "Karekodlar"];
  const body = new ReadableStream({
    async start(ctrl) {
      const send = (o: object) => ctrl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
      try {
        const rows = await labelRows(user.tenantId, ids);
        if (!rows.length) { send({ type: "error", message: "Rapor bulunamadı." }); ctrl.close(); return; }
        send({ type: "start", total: rows.length, message: `Raporlar yüklendi, ${word[0]} oluşturuluyor...` });
        const qrs: string[] = [];
        for (let i = 0; i < rows.length; i++) {
          qrs.push(await qrFor(base, rows[i]));
          send({ type: "progress", done: i + 1, total: rows.length, pct: Math.round(((i + 1) / rows.length) * 75), message: `${word[1]} oluşturuluyor... (${i + 1}/${rows.length})` });
        }
        send({ type: "progress", pct: 80, message: "PDF oluşturuluyor..." });
        const pdf = await htmlToPdf(kind === "etiket" ? labelsHtml(rows, qrs) : qrCodesHtml(rows, qrs));
        send({ type: "progress", pct: 95, message: "PDF tamamlandı, indiriliyor..." });
        send({ type: "done", pct: 100, message: `${word[2]} hazır!`, pdf: pdf.toString("base64"), filename: `${word[0]}-${stamp()}.pdf` });
      } catch (e) {
        console.error("Etiket PDF hatası", e);
        send({ type: "error", message: "PDF oluşturulamadı." });
      }
      ctrl.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" } });
}
