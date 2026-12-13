/** DÜZLEM logosu — orijinal /duzlem_logo_450.png (koyu temada beyaz) */
export function Logo({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/duzlem_logo_450.png" width="450" height="87" alt="DÜZLEM" className={className ?? "dark:brightness-0 dark:invert"} />;
}
