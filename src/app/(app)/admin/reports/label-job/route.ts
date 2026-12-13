/** Orijinalde büyük işler kuyruğa alınır (202 + is_kimligi). Bizde iş doğrudan akışla (SSE) yapılır: 200 → istemci akışa geçer. */
export async function POST() {
  return Response.json({ akis: true });
}
