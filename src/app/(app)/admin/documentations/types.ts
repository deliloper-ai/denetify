export const DOC_TYPES = [
  { value: "standard", label: "Standart" },
  { value: "instruction", label: "Talimat" },
  { value: "procedure", label: "Prosedür" },
  { value: "other", label: "Diğer" },
];
export const docTypeLabel = (v: string) => DOC_TYPES.find((t) => t.value === v)?.label ?? v;
