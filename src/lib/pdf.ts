import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { companyProfile } from "@/lib/settings";
import { readStored } from "@/lib/storage";

const run = promisify(execFile);

/** Orijinal PDF'ler sunucuda üretilip indiriliyor (dompdf). Biz aynı HTML'i makinedeki headless Chrome ile basıyoruz. */
const CHROME = process.env.PDF_CHROME_PATH
  || (process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome");

export async function htmlToPdf(html: string): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), "dz-pdf-"));
  try {
    const src = join(dir, "doc.html"), out = join(dir, "doc.pdf");
    await writeFile(src, html, "utf8");
    await run(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check",
      `--user-data-dir=${join(dir, "profile")}`, "--no-pdf-header-footer", "--run-all-compositor-stages-before-draw",
      "--virtual-time-budget=5000", `--print-to-pdf=${out}`, `file://${src}`], { timeout: 60_000 });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Firma profili + logo (data URI, dosya erişimi gerekmesin diye gömülür) */
export async function pdfBrand(tenantId: number) {
  const p = await companyProfile(tenantId);
  let logo: string | null = null;
  if (p.logoFileId) {
    const [f] = await db.select().from(schema.files).where(eq(schema.files.id, p.logoFileId));
    if (f && f.tenantId === tenantId) {
      try { logo = `data:${f.mime ?? "image/png"};base64,${(await readStored(f.storagePath)).toString("base64")}`; } catch { logo = null; }
    }
  }
  return { name: p.name, logo };
}

export function pdfResponse(buf: Buffer, filename: string, inline = false) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(buf.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Orijinal özet/saha formu PDF'lerinin ortak kabuğu: logo solda, başlık + firma sağda, lacivert çizgi; sabit alt bilgi */
export function pdfShell({ title, docTitle, brand, footer, body }: { title: string; docTitle: string; brand: { name: string; logo: string | null }; footer: string; body: string }) {
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(docTitle)}</title><style>
@page { size: A4; margin: 12mm 12mm 6mm 12mm; }
html { zoom: 1.24; }
.pg { width: 100%; border-collapse: collapse; } .pg > tfoot td { height: 12mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "DejaVu Sans", "Open Sans", Arial, sans-serif; font-size: 9px; color: #1f2937; }
.hd { display: table; width: 100%; border-bottom: 2px solid #1e3a5f; padding-bottom: 6px; margin-bottom: 12px; }
.hd > div { display: table-cell; vertical-align: middle; }
.hd .lg img { max-height: 34px; max-width: 160px; }
.hd .lg .nm { font-size: 13px; font-weight: 700; color: #111827; }
.hd .tt { text-align: right; }
.hd h1 { margin: 0; font-size: 17px; letter-spacing: .6px; color: #1e3a5f; font-weight: 800; }
.hd .co { font-size: 8px; color: #6b7280; margin-top: 3px; }
table { border-collapse: collapse; width: 100%; }
.info { border: 1px solid #d1d9e6; margin-bottom: 10px; }
.info td { border-bottom: 1px solid #e5e7eb; padding: 6px 8px; font-size: 9px; }
.info td.k { background: #eef3f8; color: #1e3a5f; font-weight: 700; }
.sec { font-size: 10.5px; font-weight: 700; color: #1e3a5f; border-bottom: 1.5px solid #1e3a5f; padding-bottom: 4px; margin: 12px 0 8px; }
.grid th { background: #1e3a5f; color: #fff; font-size: 8.5px; font-weight: 700; padding: 7px 6px; text-align: center; }
.grid th.l { text-align: left; }
.grid td { border-bottom: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb; padding: 6px; font-size: 8.5px; text-align: center; }
.grid td.l { text-align: left; }
.grid td.n { color: #6b7280; }
.grid tr:nth-child(even) td { background: #f5f7fa; }
.grid { border: 1px solid #d1d9e6; }
.sig { display: table; width: 100%; border: 1px solid #c7d2e0; margin-top: 10px; }
.sig > div { display: table-cell; width: 50%; height: 95px; padding: 9px 12px; vertical-align: top; }
.sig > div + div { border-left: 1px solid #c7d2e0; }
.sig b { display: block; color: #1e3a5f; font-size: 9px; }
.sig span { color: #9ca3af; font-size: 7.5px; }
.ft { position: fixed; bottom: 0; left: 0; right: 0; text-align: center; font-size: 7px; color: #9ca3af; border-top: 1px solid #eef0f3; padding-top: 5px; }
</style></head><body>
<table class="pg"><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>
<div class="hd"><div class="lg">${brand.logo ? `<img src="${brand.logo}" alt="">` : `<span class="nm">${esc(brand.name)}</span>`}</div>
<div class="tt"><h1>${esc(title)}</h1><div class="co">${esc(brand.name)}</div></div></div>
${body}
</td></tr></tbody></table>
<div class="ft">${footer}</div>
</body></html>`;
}

/** HTML → PNG ekran görüntüsü (headless Chrome). Genişlik/yükseklik piksel. */
export async function htmlToPng(html: string, w: number, h: number): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), "dz-png-"));
  try {
    const src = join(dir, "doc.html"), out = join(dir, "doc.png");
    await writeFile(src, html, "utf8");
    await run(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--no-default-browser-check",
      `--user-data-dir=${join(dir, "profile")}`, "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=ffffffff",
      "--run-all-compositor-stages-before-draw", "--virtual-time-budget=3000", `--window-size=${Math.round(w)},${Math.round(h)}`, `--screenshot=${out}`, `file://${src}`], { timeout: 60_000 });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
