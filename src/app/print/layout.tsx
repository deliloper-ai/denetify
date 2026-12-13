export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-neutral-300 pb-10 print:bg-white print:p-0">{children}</div>;
}
