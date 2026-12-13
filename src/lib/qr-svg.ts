import "server-only";
import QRCode from "qrcode";

/** Orijinal (simple-qrcode) çıktısıyla aynı SVG: 208px, satır satır dikdörtgen yollar, modül = ⌊188/n⌋, ortalanmış, EC=M */
export function qrSvg(text: string) {
  const q = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = q.modules.size, m = Math.floor(188 / n), o = Math.floor((208 - n * m) / 2);
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; ) {
      if (!q.modules.get(y, x)) { x++; continue; }
      let e = x; while (e < n && q.modules.get(y, e)) e++;
      const x1 = o + x * m, x2 = o + e * m, y1 = o + y * m, y2 = y1 + m;
      d += `M${x1},${y1}L${x2},${y1}L${x2},${y2}L${x1},${y2}Z`;
      x = e;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" width="208px" height="208px" viewBox="0 0 208 208"><rect x="0" y="0" width="208" height="208" fill="#ffffff" fill-opacity="1"></rect><path fill="#000000" fill-opacity="1" d="${d}"></path></svg>`;
}
