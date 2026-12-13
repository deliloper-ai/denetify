import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/* RFC 6238 TOTP (SHA-1, 6 hane, 30 sn) — Google/Microsoft Authenticator ile uyumlu. Ek paket gerektirmez. */
const ALFABE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Yaz(b: Buffer) {
  let bit = 0, deger = 0, s = "";
  for (const x of b) { deger = (deger << 8) | x; bit += 8; while (bit >= 5) { s += ALFABE[(deger >>> (bit - 5)) & 31]; bit -= 5; } }
  if (bit > 0) s += ALFABE[(deger << (5 - bit)) & 31];
  return s;
}
export function base32Oku(s: string) {
  const t = s.replace(/=+$/, "").replace(/\s+/g, "").toUpperCase();
  let bit = 0, deger = 0; const out: number[] = [];
  for (const c of t) { const i = ALFABE.indexOf(c); if (i < 0) continue; deger = (deger << 5) | i; bit += 5; if (bit >= 8) { out.push((deger >>> (bit - 8)) & 255); bit -= 8; } }
  return Buffer.from(out);
}

export const yeniGizli = () => base32Yaz(randomBytes(20));

export function kodUret(gizli: string, zaman = Date.now(), adim = 30) {
  const sayac = Math.floor(zaman / 1000 / adim);
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(sayac));
  const h = createHmac("sha1", base32Oku(gizli)).update(b).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** ±1 adım (30 sn) saat kaymasını kabul eder */
export function kodDogrula(gizli: string, kod: string, zaman = Date.now()) {
  if (!/^\d{6}$/.test(kod)) return false;
  for (const d of [-1, 0, 1]) {
    const k = kodUret(gizli, zaman + d * 30_000);
    if (timingSafeEqual(Buffer.from(k), Buffer.from(kod))) return true;
  }
  return false;
}

export const otpauthAdresi = (hesap: string, yayinci: string, gizli: string) =>
  `otpauth://totp/${encodeURIComponent(yayinci)}:${encodeURIComponent(hesap)}?secret=${gizli}&issuer=${encodeURIComponent(yayinci)}&algorithm=SHA1&digits=6&period=30`;
