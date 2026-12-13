"use client";
import * as Icons from "lucide-react";
import type { LucideProps } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Menü ikonu: küçük harfli adlar Material Icons (orijinal DÜZLEM ile aynı),
 * PascalCase adlar lucide bileşeni olarak çizilir.
 */
export function Icon({ name, className, size = 20 }: { name: string; className?: string; size?: number }) {
  if (/^[a-z0-9_]+$/.test(name)) return <span aria-hidden className={cn("material-icons leading-none", className)} style={{ fontSize: size }}>{name}</span>;
  const C = (Icons as unknown as Record<string, React.ComponentType<LucideProps>>)[name] ?? Icons.Circle;
  return <C className={className} size={size} />;
}
