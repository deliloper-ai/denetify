import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { appUrl } from "@/lib/mail";
import { PrintBar } from "../print-button";

export const metadata = { title: "Cihaz QR" };

export default async function Page({ searchParams }: PageProps<"/print/devices-qr">) {
  const user = await requirePerm("devices.qr");
  const ids = String((await searchParams).ids ?? "").split(",").map(Number).filter(Boolean);
  const base = appUrl((await headers()).get("host"));
  const rows = await db.select().from(schema.devices).where(and(eq(schema.devices.tenantId, user.tenantId), isNull(schema.devices.deletedAt), ids.length ? inArray(schema.devices.id, ids) : undefined)).orderBy(asc(schema.devices.name));
  const items = await Promise.all(rows.map(async (d) => ({ d, qr: await QRCode.toDataURL(`${base}/devices/scan/${d.scanToken}`, { margin: 0, width: 200 }) })));
  return (
    <>
      <PrintBar title={`${items.length} cihaz QR etiketi`} />
      <div className="mx-auto grid bg-white p-[10mm]" style={{ width: "210mm", gridTemplateColumns: "repeat(4, 1fr)", gap: "4mm" }}>
        {items.map(({ d, qr }) => (
          <div key={d.id} className="flex flex-col items-center rounded border border-dashed border-neutral-400 p-2 text-center text-[8pt] text-black" style={{ breakInside: "avoid" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="" style={{ width: "28mm", height: "28mm" }} />
            <div className="mt-1 font-semibold">{d.name}</div><div>{d.serialNumber}</div>
          </div>
        ))}
      </div>
    </>
  );
}
