"use client";
import { useEffect, useRef } from "react";

const kurulan = new WeakSet<Element>();

/** Vanilla sayfa betiğini kök öğe başına bir kez kurar.
    Geliştirmede StrictMode efekti iki kez çalıştırır; betikler dinleyicileri iki kez bağlarsa form iki kez gönderilir. */
export function useTekKur<T extends HTMLElement = HTMLDivElement>(kur: (el: T) => void) {
  const ref = useRef<T>(null);
  const fn = useRef(kur);
  useEffect(() => {
    const el = ref.current;
    if (!el || kurulan.has(el)) return;
    kurulan.add(el);
    fn.current(el);
  }, []);
  return ref;
}
