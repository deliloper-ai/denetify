import type { z } from "zod";

export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, unknown>;
};

/** FormData → zod ile doğrula; hata varsa form durumuna çevir */
export function parseForm<S extends z.ZodType>(schema: S, fd: FormData):
  { data: z.infer<S>; state?: undefined } | { data?: undefined; state: ActionState } {
  const raw: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    raw[k] = k in raw ? ([] as unknown[]).concat(raw[k], v) : v;
  }
  const r = schema.safeParse(raw);
  if (r.success) return { data: r.data };
  const fieldErrors: Record<string, string[]> = {};
  for (const i of r.error.issues) {
    const k = String(i.path[0] ?? "_");
    (fieldErrors[k] ??= []).push(i.message);
  }
  return { state: { error: "Lütfen işaretli alanları kontrol edin.", fieldErrors, values: raw } };
}

/** Sayfa/arama parametreleri */
export function listParams(sp: Record<string, string | string[] | undefined>, defaultSize = 25) {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const per = Number(s("per"));
  const pageSize = [10, 25, 50, 100].includes(per) ? per : defaultSize;
  const page = Math.max(1, Number(s("page")) || 1);
  return { page, pageSize, offset: (page - 1) * pageSize, q: s("q")?.trim() || undefined, s };
}
