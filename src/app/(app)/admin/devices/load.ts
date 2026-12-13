import "server-only";
import { notFound } from "next/navigation";
import { cihazGetir } from "@/lib/devices";

type U = Parameters<typeof cihazGetir>[0];
/** Düzenle / Farklı Kaydet için cihaz + periyot alanları (formdaki değer/birim/son tarih) */
export async function formCihazi(u: U, id: number) {
  const device = await cihazGetir(u, id);
  if (!device) notFound();
  const periyot = Object.fromEntries(device.schedules.map((s) => [s.type, { value: s.period_value, unit: s.period_unit, last: s.last_date }]));
  return { device, periyot };
}
