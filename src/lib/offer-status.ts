import { localDate } from "@/lib/utils";

export const OFFER_STATUS = {
  draft: { label: "Taslak", cls: "bg-gray-100 text-gray-800", icon: "edit_note" },
  sent: { label: "Gönderildi", cls: "bg-blue-100 text-blue-800", icon: "send" },
  approved: { label: "Onaylandı", cls: "bg-green-100 text-green-800", icon: "check_circle" },
  rejected: { label: "Reddedildi", cls: "bg-red-100 text-red-800", icon: "cancel" },
  expired: { label: "Süresi Doldu", cls: "bg-amber-100 text-amber-800", icon: "schedule" },
} as const;
export type OfferStatus = keyof typeof OFFER_STATUS;
/** Gönderilmiş ama geçerlilik tarihi geçmiş teklif "süresi doldu" görünür */
export const effectiveStatus = (s: OfferStatus, validUntil: string): OfferStatus =>
  s === "sent" && validUntil < localDate() ? "expired" : s;
