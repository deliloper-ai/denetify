import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { deflateSync } from "node:zlib";

/* Orijinal /auth/captcha: 168×42 PNG, 5 karakter (GD yerleşik font 5, 9×10 mürekkep), 1 px #e2e8f0 kenarlık, #f1f5f9 zemin,
   ~45 #cbd5e1 gürültü noktası, tek renkli (#93c5fd | #60a5fa) iki çizgi, karakter renkleri #0f172a / #1e3a8a / #1d4ed8.
   Cevap, imzalı ve süreli bir çerezde tutulur (sunucuda durum yok). */

export const CAPTCHA_HARFLER = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** Her satır 9 bitlik maske (en soldaki bit = sol sütun) */
const FONT: Record<string, number[]> = {"Y": [455, 455, 238, 124, 56, 56, 56, 56, 56, 56], "W": [455, 455, 455, 455, 511, 511, 511, 511, 495, 455], "8": [124, 238, 455, 238, 124, 238, 455, 455, 238, 124], "S": [254, 455, 448, 448, 254, 7, 7, 7, 455, 254], "E": [510, 448, 448, 448, 508, 448, 448, 448, 448, 510], "2": [124, 238, 455, 7, 14, 28, 56, 112, 224, 511], "6": [124, 238, 454, 448, 508, 494, 455, 455, 238, 124], "K": [455, 462, 476, 504, 496, 496, 504, 476, 462, 455], "F": [511, 448, 448, 448, 508, 448, 448, 448, 448, 448], "T": [511, 56, 56, 56, 56, 56, 56, 56, 56, 56], "3": [252, 462, 7, 14, 60, 14, 7, 7, 462, 252], "M": [455, 495, 511, 511, 511, 511, 455, 455, 455, 455], "Q": [124, 238, 455, 455, 455, 455, 511, 479, 238, 127], "5": [510, 448, 448, 508, 494, 7, 7, 455, 238, 124], "J": [31, 7, 7, 7, 7, 7, 7, 103, 126, 60], "R": [510, 455, 455, 455, 510, 504, 476, 462, 455, 455], "X": [455, 455, 238, 124, 56, 56, 124, 238, 455, 455], "A": [56, 124, 238, 455, 455, 455, 511, 455, 455, 455], "N": [455, 487, 503, 503, 511, 511, 479, 463, 463, 455], "B": [508, 462, 455, 462, 508, 462, 455, 455, 462, 508], "Z": [510, 14, 14, 28, 56, 112, 224, 448, 448, 510], "7": [511, 7, 7, 14, 28, 56, 112, 224, 448, 448], "D": [508, 462, 455, 455, 455, 455, 455, 455, 462, 508], "P": [510, 455, 455, 455, 510, 448, 448, 448, 448, 448], "V": [455, 455, 455, 238, 238, 238, 124, 124, 56, 56], "4": [14, 30, 62, 126, 238, 462, 511, 14, 14, 14], "C": [126, 231, 451, 448, 448, 448, 448, 451, 231, 126], "9": [124, 238, 455, 455, 239, 127, 7, 199, 238, 124], "H": [455, 455, 455, 455, 511, 455, 455, 455, 455, 455], "U": [455, 455, 455, 455, 455, 455, 455, 455, 238, 124], "G": [126, 231, 448, 448, 448, 463, 455, 455, 231, 126]};

const W = 168, H = 42;
type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ZEMIN = hex("#f1f5f9"), KENAR = hex("#e2e8f0"), NOKTA = hex("#cbd5e1");
const CIZGI = [hex("#93c5fd"), hex("#60a5fa")], YAZI = [hex("#0f172a"), hex("#1e3a8a"), hex("#1d4ed8")];

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(b: Buffer) { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function parca(tur: string, veri: Buffer) {
  const t = Buffer.from(tur, "ascii"), u = Buffer.alloc(4), c = Buffer.alloc(4);
  u.writeUInt32BE(veri.length); c.writeUInt32BE(crc32(Buffer.concat([t, veri])));
  return Buffer.concat([u, t, veri, c]);
}

export function captchaKodu() {
  let s = "";
  for (let i = 0; i < 5; i++) s += CAPTCHA_HARFLER[randomInt(CAPTCHA_HARFLER.length)];
  return s;
}

export function captchaPng(kod: string) {
  const px = Buffer.alloc(W * H * 3);
  const koy = (x: number, y: number, r: RGB) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; px[i] = r[0]; px[i + 1] = r[1]; px[i + 2] = r[2]; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) koy(x, y, x === 0 || y === 0 || x === W - 1 || y === H - 1 ? KENAR : ZEMIN);
  for (let i = 0; i < 45; i++) koy(1 + randomInt(W - 2), 1 + randomInt(H - 2), NOKTA);
  const cr = CIZGI[randomInt(CIZGI.length)];
  for (let n = 0; n < 2; n++) {
    let x0 = randomInt(0, 20), y0 = randomInt(2, H - 2);
    const x1 = randomInt(W - 30, W), y1 = randomInt(2, H - 2);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { koy(x0, y0, cr); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  [...kod].forEach((ch, i) => {
    const g = FONT[ch]; if (!g) return;
    const renk = YAZI[randomInt(YAZI.length)], x0 = 14 + 28 * i + randomInt(0, 5), y0 = randomInt(13, 18);
    g.forEach((satir, y) => { for (let x = 0; x < 9; x++) if (satir & (1 << (8 - x))) koy(x0 + x, y0 + y, renk); });
  });
  const ham = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) px.copy(ham, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parca("IHDR", ihdr), parca("IDAT", deflateSync(ham)), parca("IEND", Buffer.alloc(0))]);
}

/* ── İmzalı çerez ── */
export const CAPTCHA_CEREZ = "dz_captcha";
const SURE = 10 * 60_000;
const gizli = () => createHmac("sha256", "dz-misafir").update(process.env.AUTH_SECRET ?? process.env.DATABASE_URL ?? "dz").digest();
export const imzala = (s: string) => createHmac("sha256", gizli()).update(s).digest("base64url");
export function captchaCerezi(kod: string) {
  const bitis = Date.now() + SURE;
  return `${bitis}.${imzala(`captcha:${bitis}:${kod}`)}`;
}
export function captchaDogru(cerez: string | undefined, girilen: string) {
  if (!cerez || !girilen) return false;
  const [bitis, imza] = cerez.split(".");
  if (!bitis || !imza || Number(bitis) < Date.now()) return false;
  const a = Buffer.from(imza), b = Buffer.from(imzala(`captcha:${bitis}:${girilen.trim().toLocaleUpperCase("en")}`));
  return a.length === b.length && timingSafeEqual(a, b);
}
