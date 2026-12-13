export const REPORT_STATUS = {
  pending: { label: "Başlatılmadı", cls: "bg-surface-2 text-muted" },
  filling: { label: "Dolduruluyor", cls: "bg-info/10 text-info" },
  inspector_pending: { label: "Muayeneci onayı bekliyor", cls: "bg-warning/10 text-warning" },
  approver_pending: { label: "Onaylayıcı onayı bekliyor", cls: "bg-warning/10 text-warning" },
  completed: { label: "Tamamlandı", cls: "bg-success/10 text-success" },
  rejected: { label: "Reddedildi", cls: "bg-danger/10 text-danger" },
} as const;
export const REPORT_RESULT = {
  pending: { label: "Beklemede", cls: "bg-surface-2 text-muted" },
  suitable: { label: "Uygun", cls: "bg-success/10 text-success" },
  conditional: { label: "Şartlı uygun", cls: "bg-warning/10 text-warning" },
  unsuitable: { label: "Uygun değil", cls: "bg-danger/10 text-danger" },
} as const;
