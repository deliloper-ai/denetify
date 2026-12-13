/** Periyot hesapları (cihaz bakım/doğrulama/kalibrasyon, araç vadeleri) */
export type PeriodUnit = "day" | "week" | "month" | "year";
export const UNIT_LABELS: Record<PeriodUnit, string> = { day: "Gün", week: "Hafta", month: "Ay", year: "Yıl" };

export function addPeriod(isoDate: string, value: number, unit: PeriodUnit): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (unit === "day") d.setUTCDate(d.getUTCDate() + value);
  if (unit === "week") d.setUTCDate(d.getUTCDate() + value * 7);
  if (unit === "month") d.setUTCMonth(d.getUTCMonth() + value);
  if (unit === "year") d.setUTCFullYear(d.getUTCFullYear() + value);
  return d.toISOString().slice(0, 10);
}

export type DueState = "overdue" | "soon" | "planned" | "none";
export function dueState(next: string | null | undefined, today: string, soonDays = 30): DueState {
  if (!next) return "none";
  if (next < today) return "overdue";
  const diff = (Date.parse(next) - Date.parse(today)) / 86400000;
  return diff <= soonDays ? "soon" : "planned";
}
export const DUE_LABEL: Record<DueState, [string, string]> = {
  overdue: ["Gecikmiş", "bg-danger/10 text-danger"], soon: ["Yaklaşıyor", "bg-warning/10 text-warning"],
  planned: ["Planlı", "bg-success/10 text-success"], none: ["Yok", "bg-surface-2 text-muted"],
};
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** Ara doğrulama kabul toleransı birimleri */
export const MEASURE_UNITS = [
  "mm", "cm", "m", "µm", "inç", "bar", "mbar", "Pa", "kPa", "MPa", "psi", "°C", "°F", "K", "%RH", "g", "kg", "t", "N", "kN", "Nm", "kgf",
  "V", "mV", "kV", "A", "mA", "kA", "Ω", "mΩ", "kΩ", "MΩ", "W", "kW", "Hz", "kHz", "lux", "dB", "dB(A)", "m/s", "m/s²", "rpm", "s", "ms",
  "L", "mL", "m³", "m³/h", "L/min", "ppm", "°", "%",
];
