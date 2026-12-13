import type { Category, Question, TemplateSchema } from "./types";

/** Cevap biçimleri:
 * - liste kategorisi: answers[q.id] = string | string[] | number | PassFail
 * - tablo kategorisi: answers[cat.id] = Array<Record<q.id, ...>>
 * - görsel bölümü: answers[section.id] = { fileId, caption }[]
 * - metin bölümü: answers[section.id] = html
 */
export type PassFail = { v?: string; note?: string; severity?: "minor" | "major" };
export type Answers = Record<string, unknown>;
export type Defect = { no: number; section: string; question: string; note: string; severity: "minor" | "major"; row?: number };

export const PASS = "Uygun", FAIL = "Uygun Değil";

export function asPassFail(v: unknown): PassFail {
  if (v && typeof v === "object" && !Array.isArray(v)) return v as PassFail;
  return typeof v === "string" ? { v } : {};
}

export function computeDefects(schema: TemplateSchema, answers: Answers): Defect[] {
  const out: Defect[] = [];
  for (const s of schema.sections) {
    if (s.hidden || s.kind !== "questions") continue;
    for (const c of s.categories) {
      if (c.hidden) continue;
      const fails = (q: Question, val: unknown, row?: number) => {
        if (q.type !== "pass_fail") return;
        const pf = asPassFail(val);
        if (pf.v === FAIL) out.push({ no: out.length + 1, section: s.title, question: q.text, note: pf.note ?? "", severity: pf.severity ?? q.failSeverity ?? "minor", row });
      };
      if (c.layout === "table") (answers[c.id] as Record<string, unknown>[] | undefined ?? []).forEach((r, i) => c.questions.forEach((q) => fails(q, r[q.id], i + 1)));
      else c.questions.forEach((q) => fails(q, answers[q.id]));
    }
  }
  return out;
}

export function systemResult(defects: Defect[]): "suitable" | "conditional" | "unsuitable" {
  if (defects.some((d) => d.severity === "major")) return "unsuitable";
  if (defects.length) return "conditional";
  return "suitable";
}

export const RESULT_TEXT = {
  suitable: "Kullanılması uygundur.",
  conditional: "(Minör) Yazılı eksiklikler giderilmeden kullanılması uygundur.",
  unsuitable: "Kullanılması uygun değildir.",
  pending: "",
} as const;

/** Zorunlu ama boş soruları listeler */
export function missingRequired(schema: TemplateSchema, answers: Answers): string[] {
  const miss: string[] = [];
  const empty = (v: unknown) => v == null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !(v as PassFail).v);
  for (const s of schema.sections) {
    if (s.hidden || s.kind !== "questions") continue;
    for (const c of s.categories as Category[]) {
      if (c.hidden || c.layout === "table") continue;
      for (const q of c.questions) if (q.required && empty(answers[q.id])) miss.push(q.text);
    }
  }
  return miss;
}

/** %companies.name% gibi hazır cevap değişkenlerini çözer */
export function resolvePreset(text: string, ctx: Record<string, string | null | undefined>) {
  return text.replace(/%([a-z_.]+)%/g, (m, k: string) => ctx[k] ?? "");
}

export function display(q: Question, v: unknown): string {
  if (v == null || v === "") return "";
  if (q.type === "pass_fail") { const pf = asPassFail(v); return pf.v ?? ""; }
  if (Array.isArray(v)) return v.join(", ");
  return `${v}${q.unit && q.type === "number" ? ` ${q.unit}` : ""}`;
}
