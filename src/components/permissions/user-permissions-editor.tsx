"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { saveUserPermissions } from "@/lib/auth/permission-actions";
import { cn } from "@/lib/utils";
import type { PermGroup } from "./permission-data";

type Override = { key: string; type: "grant" | "revoke"; expiresAt: string | null };

export function UserPermissionsEditor({ userId, groups, rolePerms, overrides, readOnly }: {
  userId: number; groups: PermGroup[]; rolePerms: string[]; overrides: Override[]; readOnly?: boolean;
}) {
  const role = useMemo(() => new Set(rolePerms), [rolePerms]);
  const [ov, setOv] = useState<Record<string, Override>>(() => Object.fromEntries(overrides.map((o) => [o.key, o])));
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const nq = q.toLocaleLowerCase("tr");
  const effective = (k: string) => (ov[k]?.type === "grant" ? true : ov[k]?.type === "revoke" ? false : role.has(k));
  const total = groups.reduce((a, g) => a + g.perms.filter((p) => effective(p.key)).length, 0);

  const set = (key: string, type: "" | "grant" | "revoke") =>
    setOv((o) => {
      const n = { ...o };
      if (!type) delete n[key]; else n[key] = { key, type, expiresAt: o[key]?.expiresAt ?? null };
      return n;
    });

  return (
    <ActionForm action={saveUserPermissions.bind(null, userId)} className="space-y-3">
      {() => (<>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="İzin ara…" className="input pl-9" />
          </div>
          <span className="text-sm text-muted">Etkin izin: <b className="text-fg">{total}</b> · Özel ayar: <b className="text-fg">{Object.keys(ov).length}</b></span>
          {!readOnly && <SubmitButton className="ml-auto">İzinleri kaydet</SubmitButton>}
        </div>
        {Object.values(ov).map((o) => (
          <span key={o.key}>
            <input type="hidden" name={`o:${o.key}`} value={o.type} />
            {o.expiresAt && <input type="hidden" name={`e:${o.key}`} value={o.expiresAt} />}
          </span>
        ))}
        {groups.map((g) => {
          const perms = g.perms.filter((p) => !nq || p.name.toLocaleLowerCase("tr").includes(nq) || p.key.includes(nq));
          if (!perms.length) return null;
          const isOpen = open[g.key] ?? !!nq;
          const on = g.perms.filter((p) => effective(p.key)).length;
          return (
            <div key={g.key} className="card overflow-hidden">
              <button type="button" onClick={() => setOpen((o) => ({ ...o, [g.key]: !isOpen }))} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                <ChevronDown className={cn("size-4 text-muted transition-transform", !isOpen && "-rotate-90")} />
                <span className="flex-1 text-sm font-medium">{g.name}</span>
                <span className="text-xs text-muted">{on}/{g.perms.length}</span>
              </button>
              {isOpen && (
                <ul className="divide-y divide-border border-t border-border">
                  {perms.map((p) => {
                    const o = ov[p.key];
                    const eff = effective(p.key);
                    return (
                      <li key={p.key} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
                        <span className={cn("grid size-5 place-items-center rounded-full", eff ? "bg-success/15 text-success" : "bg-surface-2 text-muted")}>
                          {eff ? <Check className="size-3" /> : <X className="size-3" />}
                        </span>
                        <span className="min-w-48 flex-1">{p.name}<span className="ml-2 font-mono text-[11px] text-muted">{p.key}</span></span>
                        <span className="text-xs text-muted">Rol: {role.has(p.key) ? "var" : "yok"}</span>
                        <select disabled={readOnly} value={o?.type ?? ""} onChange={(e) => set(p.key, e.target.value as "" | "grant" | "revoke")}
                          className={cn("input h-8 w-32 text-xs", o?.type === "grant" && "border-success text-success", o?.type === "revoke" && "border-danger text-danger")}>
                          <option value="">Rolden</option>
                          <option value="grant">Ver</option>
                          <option value="revoke">Kaldır</option>
                        </select>
                        {o && (
                          <input type="date" disabled={readOnly} value={o.expiresAt ?? ""} title="Bitiş tarihi (boş = süresiz)"
                            onChange={(e) => setOv((x) => ({ ...x, [p.key]: { ...o, expiresAt: e.target.value || null } }))}
                            className="input h-8 w-36 text-xs" />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </>)}
    </ActionForm>
  );
}
