"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Orijinal DÜZLEM tarih alanı: flatpickr (tr, pazartesi başlangıç, altInput d.m.Y, form değeri Y-m-d).
 * DOM ve sınıf adları flatpickr 4.6 ile aynı; CSS globals.css içinde (".flatpickr-*").
 */
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const WEEK = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (v?: string | null) => { const m = v?.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
export const trDate = (v?: string | null) => { const d = parse(v); return d ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : ""; };
const timeOf = (v?: string | null) => { const t = v?.match(/[T ](\d{2}):(\d{2})/); return t ? [+t[1], +t[2]] : null; };

const ARROW_L = "M5.207 8.471l7.146 7.147-0.707 0.707-7.853-7.854 7.854-7.853 0.707 0.707-7.147 7.146z";
const ARROW_R = "M13.207 8.472l-7.854 7.854-0.707-0.707 7.146-7.146-7.146-7.148 0.707-0.707 7.854 7.854z";

type Props = {
  name?: string; id?: string; value?: string; defaultValue?: string; onChange?: (v: string) => void;
  required?: boolean; className?: string; ariaLabel?: string; placeholder?: string; min?: string; max?: string; disabled?: boolean;
  /** flatpickr enableTime + time_24hr: değer "Y-m-dTH:i", görünen "d.m.Y H:i" */
  enableTime?: boolean; minuteIncrement?: number; defaultHour?: number;
};

export function DateInput({ name, id, value, defaultValue, onChange, required, className, ariaLabel, placeholder = "", min, max, disabled, enableTime, minuteIncrement = 5, defaultHour = 12 }: Props) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const v = value ?? inner;
  const set = (x: string) => { if (value === undefined) setInner(x); onChange?.(x); };
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parse(v) ?? new Date());
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean }>({ top: 0, left: 0, above: false });
  const inp = useRef<HTMLInputElement>(null);
  const cal = useRef<HTMLDivElement>(null);

  const show = () => {
    if (disabled) return;
    const r = inp.current!.getBoundingClientRect();
    const h = 310, above = r.bottom + h > window.innerHeight && r.top > h;
    setPos({ top: (above ? r.top - h - 2 : r.bottom + 2) + window.scrollY, left: r.left + window.scrollX, above });
    setView(parse(v) ?? new Date());
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!cal.current?.contains(e.target as Node) && e.target !== inp.current) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  const sel = parse(v), today = new Date(), lo = parse(min), hi = parse(max);
  const [hh, mm] = timeOf(v) ?? [defaultHour, 0];
  const withTime = (d: Date, h: number, mi: number) => `${iso(d)}T${pad(h)}:${pad(mi)}`;
  const setTime = (h: number, mi: number) => { const d = sel ?? new Date(); set(withTime(d, (h + 24) % 24, (mi + 60) % 60)); };
  const shown = v ? (enableTime ? `${trDate(v)} ${pad(hh)}:${pad(mm)}` : trDate(v)) : "";
  const y = view.getFullYear(), m = view.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, i) => new Date(y, m, 1 - first + i));
  const same = (a: Date | null, b: Date) => !!a && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  return (
    <>
      {(name || id) && <input type="hidden" name={name || undefined} id={id} value={v} required={required} className="flatpickr-input" />}
      <input ref={inp} className={`${className ?? ""} flatpickr-input${open ? " active" : ""}`} placeholder={placeholder} required={required} tabIndex={0} type="text" readOnly
        aria-label={ariaLabel} value={shown} disabled={disabled} onClick={show} onFocus={show} onKeyDown={(e) => { if (e.key === "Enter") show(); }} />
      {open && createPortal(
        <div ref={cal} className={`flatpickr-calendar${enableTime ? " hasTime" : ""} animate open ${pos.above ? "arrowBottom" : "arrowTop"} arrowLeft`} tabIndex={-1} style={{ top: pos.top, left: pos.left, right: "auto" }}>
          <div className="flatpickr-months">
            <span className="flatpickr-prev-month" onClick={() => setView(new Date(y, m - 1, 1))}><svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 17 17"><path d={ARROW_L} /></svg></span>
            <div className="flatpickr-month">
              <div className="flatpickr-current-month">
                <select className="flatpickr-monthDropdown-months" aria-label="Month" tabIndex={-1} value={m} onChange={(e) => setView(new Date(y, +e.target.value, 1))}>
                  {MONTHS.map((n, i) => <option key={n} className="flatpickr-monthDropdown-month" value={i} tabIndex={-1}>{n}</option>)}
                </select>
                <div className="numInputWrapper">
                  <input className="numInput cur-year" type="number" tabIndex={-1} aria-label="Year" value={y} onChange={(e) => { const n = +e.target.value; if (n > 999) setView(new Date(n, m, 1)); }} />
                  <span className="arrowUp" onClick={() => setView(new Date(y + 1, m, 1))} /><span className="arrowDown" onClick={() => setView(new Date(y - 1, m, 1))} />
                </div>
              </div>
            </div>
            <span className="flatpickr-next-month" onClick={() => setView(new Date(y, m + 1, 1))}><svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 17 17"><path d={ARROW_R} /></svg></span>
          </div>
          <div className="flatpickr-innerContainer">
            <div className="flatpickr-rContainer">
              <div className="flatpickr-weekdays"><div className="flatpickr-weekdaycontainer">{WEEK.map((w) => <span key={w} className="flatpickr-weekday">{w}</span>)}</div></div>
              <div className="flatpickr-days" tabIndex={-1}>
                <div className="dayContainer">
                  {days.map((d) => {
                    const off = d.getMonth() !== m, dis = (lo && d < lo) || (hi && d > hi);
                    const cls = ["flatpickr-day", off && (d < view ? "prevMonthDay" : "nextMonthDay"), same(today, d) && "today", same(sel, d) && "selected", dis && "flatpickr-disabled"].filter(Boolean).join(" ");
                    return (
                      <span key={d.getTime()} className={cls} aria-label={`${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`} tabIndex={-1}
                        onClick={() => { if (dis) return; if (enableTime) set(withTime(d, hh, mm)); else { set(iso(d)); setOpen(false); } }}>{d.getDate()}</span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          {enableTime && (
            <div className="flatpickr-time time24hr" tabIndex={-1}>
              <div className="numInputWrapper">
                <input className="numInput flatpickr-hour" type="number" aria-label="Hour" tabIndex={-1} step={1} min={0} max={23} value={pad(hh)} onChange={(e) => setTime(Math.min(23, Math.max(0, +e.target.value || 0)), mm)} />
                <span className="arrowUp" onClick={() => setTime(hh + 1, mm)} /><span className="arrowDown" onClick={() => setTime(hh - 1, mm)} />
              </div>
              <span className="flatpickr-time-separator">:</span>
              <div className="numInputWrapper">
                <input className="numInput flatpickr-minute" type="number" aria-label="Minute" tabIndex={-1} step={minuteIncrement} min={0} max={59} value={pad(mm)} onChange={(e) => setTime(hh, Math.min(59, Math.max(0, +e.target.value || 0)))} />
                <span className="arrowUp" onClick={() => setTime(hh, mm + minuteIncrement)} /><span className="arrowDown" onClick={() => setTime(hh, mm - minuteIncrement)} />
              </div>
            </div>)}
        </div>, document.body)}
    </>
  );
}
