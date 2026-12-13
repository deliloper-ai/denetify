/** Denetify logosu — /denetify-logo.svg (koyu temada beyaz) */
export function Logo({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/denetify-logo.svg" width="450" height="87" alt="Denetify" className={className ?? "dark:brightness-0 dark:invert"} />;
}
