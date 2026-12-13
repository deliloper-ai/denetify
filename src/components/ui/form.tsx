"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Select } from "./select";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";

const PendingCtx = createContext(false);

/**
 * Server action'a bağlı form: alan hatalarını ve genel hatayı gösterir.
 * Gönderim onSubmit + startTransition ile yapılır; böylece React formu otomatik sıfırlamaz,
 * hata durumunda kullanıcının girdikleri olduğu gibi kalır. Başarıda form sıfırlanır.
 */
export function ActionForm({ action, children, className }: {
  action: (s: ActionState, f: FormData) => Promise<ActionState>;
  children: (state: ActionState) => React.ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) { ref.current?.reset(); if (state.message) toast.success(state.message); }
    else if (state.error) {
      toast.error(state.error, { description: state.fieldErrors ? `${Object.keys(state.fieldErrors).length} alanda hata var.` : undefined });
      // ilk hatalı alana kaydır
      setTimeout(() => ref.current?.querySelector(".border-danger")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    }
  }, [state]);
  return (
    <form
      ref={ref}
      action={formAction}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
      className={className}
      noValidate
    >
      <PendingCtx.Provider value={pending}>
        {state.error && <div role="alert" className="mb-4 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</div>}
        {children(state)}
      </PendingCtx.Provider>
    </form>
  );
}

export function Field({ label, name, error, hint, required, className, children }: {
  label: string; name: string; error?: string[]; hint?: string; required?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={name} className="label">{label}{required && <><span className="text-[#dc2626]"> *</span><span className="sr-only"> (zorunlu)</span></>}</label>
      {children}
      {error?.[0] ? <p className="mt-1 text-xs text-danger">{error[0]}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** Hatalı gönderimden sonra kullanıcının girdiği değeri korur (şifre alanları hariç) */
function keep(state: ActionState, name: string, fallback: unknown, type?: string) {
  if (type === "password") return undefined;
  const v = state.values?.[name];
  return (v !== undefined ? v : fallback) as string | number | readonly string[] | undefined;
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { label: string; name: string; state: ActionState; hint?: string; wrapClass?: string };
export function TextField({ label, name, state, hint, wrapClass, required, defaultValue, ...rest }: InputProps) {
  const err = state.fieldErrors?.[name];
  return (
    <Field label={label} name={name} error={err} hint={hint} required={required} className={wrapClass}>
      <input {...rest} id={name} name={name} className={cn("input", err && "border-danger")} defaultValue={keep(state, name, defaultValue, rest.type)} />
    </Field>
  );
}

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; name: string; state: ActionState; hint?: string; wrapClass?: string };
export function TextAreaField({ label, name, state, hint, wrapClass, required, defaultValue, ...rest }: TextareaProps) {
  const err = state.fieldErrors?.[name];
  return (
    <Field label={label} name={name} error={err} hint={hint} required={required} className={wrapClass}>
      <textarea rows={3} {...rest} id={name} name={name} className={cn("input", err && "border-danger")} defaultValue={keep(state, name, defaultValue)} />
    </Field>
  );
}

type SelectProps = {
  label: string; name: string; state: ActionState; options: { value: string | number; label: string; hint?: string }[]; placeholder?: string; hint?: string; wrapClass?: string;
  required?: boolean; defaultValue?: string | number | null; disabled?: boolean; onChange?: (v: string) => void; searchable?: boolean;
};
export function SelectField({ label, name, state, options, placeholder, hint, wrapClass, required, defaultValue, disabled, onChange, searchable }: SelectProps) {
  const err = state.fieldErrors?.[name];
  const kept = keep(state, name, defaultValue);
  return (
    <Field label={label} name={name} error={err} hint={hint} required={required} className={wrapClass}>
      <Select key={state.values ? JSON.stringify(state.values[name] ?? "") : "init"} id={name} name={name} options={options} placeholder={placeholder ?? "Seçiniz"} clearable={placeholder !== undefined}
        defaultValue={kept == null ? "" : String(kept)} invalid={!!err} disabled={disabled} onChange={onChange} searchable={searchable} />
    </Field>
  );
}

export function Toggle({ label, name, defaultChecked, hint }: { label: string; name: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-border transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-brand peer-checked:after:translate-x-4" />
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function SubmitButton({ children = "Kaydet", className }: { children?: React.ReactNode; className?: string }) {
  const ctx = useContext(PendingCtx);
  const { pending: native } = useFormStatus();
  const pending = ctx || native;
  return (
    <button type="submit" className={cn("btn-success", className)} disabled={pending}>
      {pending && <Loader2 className="size-4 animate-spin" />}{children}
    </button>
  );
}

/** İki adımlı silme düğmesi (tarayıcı confirm() kullanmaz) */
export function DeleteButton({ action, label = "Sil", confirmText = "Emin misiniz?" }: { action: () => Promise<void>; label?: string; confirmText?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  if (!armed) return <button type="button" onClick={() => setArmed(true)} className="btn-ghost btn-sm text-danger"><Trash2 className="size-3.5" />{label}</button>;
  return (
    <form action={action} className="inline-flex items-center gap-1">
      <span className="text-xs text-danger">{confirmText}</span>
      <button className="btn-danger btn-sm">Evet, sil</button>
      <button type="button" onClick={() => setArmed(false)} className="btn-ghost btn-sm">Vazgeç</button>
    </form>
  );
}
