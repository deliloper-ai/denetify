/** Orijinal window.duzlemTelefon (app.js) — bicimle/sade; "0212 555 00 00" maskesi */
const A = "90";
export function bicimle(e: string): string {
  let t = String(e ?? "").trim();
  if (/^00/.test(t)) t = "+" + t.slice(2);
  const n = t.startsWith("+");
  let r = t.replace(/\D/g, "");
  if (r === "9" || r === A) return (n ? "+" : "") + r;
  if (n && !r.startsWith(A)) return r ? "+" + r.slice(0, 15) : "+";
  if (!n && r.length >= 11 && !/^(0|90)/.test(r)) return r.slice(0, 15);
  if (r.startsWith(A)) r = r.slice(2);
  const i = r.startsWith("0");
  if (i) r = r.slice(1);
  r = r.slice(0, 10);
  if (r === "") return i ? "0" : "";
  let a = "0" + r.slice(0, 3);
  if (r.length > 3) a += " " + r.slice(3, 6);
  if (r.length > 6) a += " " + r.slice(6, 8);
  if (r.length > 8) a += " " + r.slice(8, 10);
  return a;
}
export function sade(e: string): string {
  const t = bicimle(e), n = t.replace(/\D/g, "");
  return (t.startsWith("+") ? n.length <= 2 : n === "0") ? "" : t.startsWith("+") ? t : n;
}
