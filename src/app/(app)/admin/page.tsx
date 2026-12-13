import { redirect } from "next/navigation";

/** Panel girişi: /admin → Gösterge Paneli (ana adres artık tanıtım sitesi) */
export default function AdminKok() { redirect("/dashboard"); }
