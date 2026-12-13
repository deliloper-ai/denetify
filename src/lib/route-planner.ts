import "server-only";
import { and, count, desc, eq, ilike, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { RotaDurak } from "@/db/schema/resources";
import { audit } from "@/lib/audit";
import { esc, htmlToPdf, pdfBrand, pdfShell } from "@/lib/pdf";

/* Orijinal /api/route-planner/* karşılığı (route-planner.js ile aynı yanıt biçimi: { status: "success" | "error", data, meta }). */

type U = { id: number; tenantId: number; can: (k: string) => boolean };
type Ayar = { lat?: number | null; lon?: number | null; label?: string | null; preferred_vehicle_id?: number | null; preferred_driver_id?: number | null; optimization?: string };
export type Durak = {
  group_key: string; company: { id: number; name: string }; branch: { id: number; name: string } | null;
  address: string | null; city: string | null; district: string | null; latitude: number; longitude: number;
  distance_km: number; cumulative_km: number; from_origin_km: number; work_order_count: number; work_orders: { id: number; number: string; status?: string }[];
};
const ALGO = ["haversine", "nearest_neighbor", "two_opt"] as const;
const W = schema.workOrders, C = schema.companies, B = schema.companyBranches, P = schema.routePlans;
export const hata = (message: string, status = 422, errors?: Record<string, string[]>) => ({ status, json: { status: "error", message, ...(errors ? { errors } : {}) } });
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Kuş uçuşu mesafe (km) */
export function haversine(a: [number, number], b: [number, number]) {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Durak sıralama: haversine = başlangıca uzaklığa göre, nearest_neighbor = en yakın komşu, two_opt = en yakın komşu + 2-opt iyileştirme */
function sirala<T extends { latitude: number; longitude: number }>(o: [number, number], list: T[], algo: string): T[] {
  const p = (x: T): [number, number] => [x.latitude, x.longitude];
  if (algo === "haversine") return [...list].sort((a, b) => haversine(o, p(a)) - haversine(o, p(b)));
  const kalan = [...list], yol: T[] = [];
  let cur = o;
  while (kalan.length) {
    let bi = 0, bd = Infinity;
    kalan.forEach((x, i) => { const d = haversine(cur, p(x)); if (d < bd) { bd = d; bi = i; } });
    const [x] = kalan.splice(bi, 1); yol.push(x); cur = p(x);
  }
  if (algo !== "two_opt" || yol.length < 3) return yol;
  const nokta = (i: number) => (i < 0 ? o : p(yol[i]));
  let iyilesti = true, tur = 0;
  while (iyilesti && tur++ < 50) {
    iyilesti = false;
    for (let i = 0; i < yol.length - 1; i++) for (let k = i + 1; k < yol.length; k++) {
      const a = nokta(i - 1), b = nokta(i), c = nokta(k), d = k + 1 < yol.length ? nokta(k + 1) : null;
      const once = haversine(a, b) + (d ? haversine(c, d) : 0), sonra = haversine(a, c) + (d ? haversine(b, d) : 0);
      if (sonra + 1e-9 < once) { yol.splice(i, k - i + 1, ...yol.slice(i, k + 1).reverse()); iyilesti = true; }
    }
  }
  return yol;
}

/** Sıralı duraklara mesafe alanlarını yazar (distance_km = önceki noktadan kuş uçuşu) */
function mesafele(o: [number, number], list: Omit<Durak, "distance_km" | "cumulative_km" | "from_origin_km">[]): Durak[] {
  let onceki = o, top = 0;
  return list.map((s) => {
    const n: [number, number] = [s.latitude, s.longitude], d = haversine(onceki, n);
    top += d; onceki = n;
    return { ...s, distance_km: r2(d), cumulative_km: r2(top), from_origin_km: r2(haversine(o, n)) };
  });
}

export async function ayarGetir(u: U): Promise<Ayar> {
  const [r] = await db.select({ p: schema.users.preferences }).from(schema.users).where(eq(schema.users.id, u.id));
  return ((r?.p ?? {}) as Record<string, unknown>).route_planner as Ayar ?? {};
}
async function ayarYaz(u: U, yama: Ayar) {
  const [r] = await db.select({ p: schema.users.preferences }).from(schema.users).where(eq(schema.users.id, u.id));
  const p = { ...((r?.p ?? {}) as Record<string, unknown>) };
  p.route_planner = { ...((p.route_planner as Ayar) ?? {}), ...yama };
  await db.update(schema.users).set({ preferences: p }).where(eq(schema.users.id, u.id));
}

export async function araclar(u: U) {
  const V = schema.vehicles;
  const rows = await db.select({ id: V.id, plate: V.plateNumber, brand: V.brand, model: V.model }).from(V)
    .where(and(eq(V.tenantId, u.tenantId), eq(V.status, "active"), isNull(V.deletedAt))).orderBy(V.plateNumber);
  return rows.map((v) => ({ id: v.id, label: [v.plate, [v.brand, v.model].filter(Boolean).join(" ")].filter(Boolean).join(" — ") }));
}

/** Sayfa açılışı (orijinal routePlanner boot) */
export async function bootVerisi(u: U) {
  const a = await ayarGetir(u);
  return {
    savedLat: a.lat ?? null, savedLon: a.lon ?? null, savedLabel: a.label ?? null,
    preferredVehicleId: a.preferred_vehicle_id ?? null, preferredDriverId: a.preferred_driver_id ?? null,
    optimization: a.optimization ?? "haversine", vehicles: await araclar(u), initialStops: null,
  };
}

function konumDogrula(q: Record<string, unknown>) {
  const lat = Number(q.lat), lng = Number(q.lng);
  if (q.lat === undefined || q.lat === "" || isNaN(lat) || lat < -90 || lat > 90) return hata("Geçerli bir enlem giriniz.", 422, { lat: ["Geçerli bir enlem giriniz."] });
  if (q.lng === undefined || q.lng === "" || isNaN(lng) || lng < -180 || lng > 180) return hata("Geçerli bir boylam giriniz.", 422, { lng: ["Geçerli bir boylam giriniz."] });
  return { lat, lng };
}
const algoSec = (a: unknown) => (ALGO as readonly string[]).includes(String(a)) ? String(a) : "nearest_neighbor";

/** GET /api/route-planner — kullanıcının aktif iş emirleri, konum noktasına göre gruplanıp sıralanır */
export async function isEmriDuraklari(u: U, q: Record<string, string>) {
  const k = konumDogrula(q);
  if ("status" in k) return k;
  const algo = algoSec(q.algorithm);
  await ayarYaz(u, { lat: k.lat, lon: k.lng, label: q.label || null, optimization: algo });
  // Orijinal: kısmen tamamlanan (partial) iş emri rotaya alınmaz ve "konum yok" uyarısına da sayılmaz (orijinalde IE.26.00001 → warnings: [])
  const kosul = [eq(W.tenantId, u.tenantId), isNull(W.deletedAt), eq(W.status, "not_started")];
  if (!u.can("work_orders.view_all")) kosul.push(inArray(W.id, db.select({ id: schema.workOrderStaff.workOrderId }).from(schema.workOrderStaff).where(eq(schema.workOrderStaff.userId, u.id))));
  const rows = await db.select({ id: W.id, no: W.no, status: W.status, c: { id: C.id, name: C.name, city: C.city, district: C.district, address: C.address, lat: C.lat, lng: C.lng }, b: { id: B.id, name: B.name, city: B.city, district: B.district, address: B.address, lat: B.lat, lng: B.lng } })
    .from(W).innerJoin(C, eq(C.id, W.companyId)).leftJoin(B, eq(B.id, W.branchId)).where(and(...kosul)).orderBy(W.id);
  const gruplar = new Map<string, Omit<Durak, "distance_km" | "cumulative_km" | "from_origin_km">>();
  let konumsuz = 0;
  for (const r of rows) {
    const sube = r.b?.id && r.b.lat != null && r.b.lng != null ? r.b : null;
    const lat = sube ? sube.lat : r.c.lat, lng = sube ? sube.lng : r.c.lng;
    if (lat == null || lng == null) { konumsuz++; continue; }
    const key = sube ? `b_${sube.id}` : `c_${r.c.id}`;
    const g = gruplar.get(key) ?? {
      group_key: key, company: { id: r.c.id, name: r.c.name }, branch: sube ? { id: sube.id!, name: sube.name! } : null,
      address: (sube ? sube.address : r.c.address) ?? null, city: (sube ? sube.city : r.c.city) ?? null, district: (sube ? sube.district : r.c.district) ?? null,
      latitude: lat, longitude: lng, work_order_count: 0, work_orders: [],
    };
    g.work_orders.push({ id: r.id, number: r.no, status: r.status }); g.work_order_count = g.work_orders.length;
    gruplar.set(key, g);
  }
  const o: [number, number] = [k.lat, k.lng];
  const data = mesafele(o, sirala(o, [...gruplar.values()], algo));
  const warnings = konumsuz ? [{ code: "missing_coordinates", message: `${konumsuz} iş emrinin firmasında/şubesinde konum bilgisi olmadığı için rotaya eklenmedi.` }] : [];
  return { status: 200, json: { status: "success", data, meta: { algorithm: algo, origin: { lat: k.lat, lng: k.lng, label: q.label || null }, warnings } } };
}

/** POST /api/route-planner/manual — seçilen firma/şubelerden rota */
export async function manuelRota(u: U, body: Record<string, unknown>) {
  const k = konumDogrula(body);
  if ("status" in k) return k;
  const hedefler = Array.isArray(body.targets) ? (body.targets as { company_id?: unknown; branch_id?: unknown }[]).slice(0, 50) : [];
  if (!hedefler.length) return hata("En az bir durak seçiniz.", 422, { targets: ["En az bir durak seçiniz."] });
  const algo = algoSec(body.algorithm);
  const cIds = [...new Set(hedefler.map((t) => Number(t.company_id)).filter(Boolean))], bIds = [...new Set(hedefler.map((t) => Number(t.branch_id)).filter(Boolean))];
  const firmalar = cIds.length ? await db.select().from(C).where(and(eq(C.tenantId, u.tenantId), inArray(C.id, cIds), isNull(C.deletedAt))) : [];
  const subeler = bIds.length ? await db.select().from(B).where(and(inArray(B.id, bIds), inArray(B.companyId, cIds.length ? cIds : [0]))) : [];
  const warnings: { code: string; message: string }[] = [];
  const list: Omit<Durak, "distance_km" | "cumulative_km" | "from_origin_km">[] = [];
  for (const t of hedefler) {
    const f = firmalar.find((x) => x.id === Number(t.company_id));
    if (!f) continue;
    const s = t.branch_id ? subeler.find((x) => x.id === Number(t.branch_id)) : null;
    const lat = s ? s.lat : f.lat, lng = s ? s.lng : f.lng;
    if (lat == null || lng == null) { warnings.push({ code: "missing_coordinates", message: `${s ? `${f.name} — ${s.name}` : f.name} için konum bilgisi yok; rotaya eklenmedi.` }); continue; }
    const key = s ? `b_${s.id}` : `c_${f.id}`;
    if (list.some((x) => x.group_key === key)) continue;
    list.push({ group_key: key, company: { id: f.id, name: f.name }, branch: s ? { id: s.id, name: s.name } : null, address: (s ? s.address : f.address) ?? null, city: (s ? s.city : f.city) ?? null, district: (s ? s.district : f.district) ?? null, latitude: lat, longitude: lng, work_order_count: 0, work_orders: [] });
  }
  if (!list.length) return hata("Seçilen duraklarda konum bilgisi bulunamadı.", 422, { targets: ["Seçilen duraklarda konum bilgisi bulunamadı."] });
  await ayarYaz(u, { lat: k.lat, lon: k.lng, label: typeof body.label === "string" ? body.label : null, optimization: algo });
  const o: [number, number] = [k.lat, k.lng];
  return { status: 200, json: { status: "success", data: mesafele(o, sirala(o, list, algo)), meta: { algorithm: algo, warnings } } };
}

/** GET /api/route-planner/companies/search */
export async function firmaAra(u: U, q: Record<string, string>) {
  const s = (q.q ?? "").trim().slice(0, 120);
  if (s.length < 2) return { status: 200, json: { status: "success", data: [] } };
  const like = `%${s.replace(/[%_\\]/g, (m) => "\\" + m)}%`, limit = Math.min(50, Math.max(1, Number(q.limit) || 20));
  const kosul = [eq(C.tenantId, u.tenantId), isNull(C.deletedAt), or(ilike(C.name, like), ilike(C.city, like), ilike(C.district, like))!];
  if (q.konumsuz !== "1") kosul.push(isNotNull(C.lat));
  const firmalar = await db.select({ id: C.id, name: C.name, city: C.city, district: C.district, lat: C.lat, lng: C.lng }).from(C).where(and(...kosul)).orderBy(C.name).limit(limit);
  const subeler = firmalar.length ? await db.select({ id: B.id, companyId: B.companyId, name: B.name, city: B.city, district: B.district, lat: B.lat, lng: B.lng }).from(B).where(and(inArray(B.companyId, firmalar.map((f) => f.id)), isNotNull(B.lat), isNotNull(B.lng))).orderBy(B.name) : [];
  const data = firmalar.map((f) => ({
    id: f.id, name: f.name, city: f.city, district: f.district, konum_var: f.lat != null && f.lng != null, latitude: f.lat, longitude: f.lng,
    branches: subeler.filter((b) => b.companyId === f.id).map((b) => ({ id: b.id, name: b.name, city: b.city, district: b.district, latitude: b.lat, longitude: b.lng })),
  }));
  return { status: 200, json: { status: "success", data } };
}

const geoOnbellek = new Map<string, { lat: number; lng: number; display_name: string } | null>();
/** GET /api/route-planner/geocode — il/ilçe adından koordinat (OpenStreetMap Nominatim) */
export async function geocode(q: string) {
  const s = (q ?? "").trim().slice(0, 200);
  if (!s) return hata("Arama metni zorunludur.", 422, { q: ["Arama metni zorunludur."] });
  if (!geoOnbellek.has(s)) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: s, format: "json", limit: "1", countrycodes: "tr", "accept-language": "tr" })}`;
      const r = await fetch(url, { headers: { "User-Agent": "Denetify-RotaPlanlayici/1.0" }, signal: AbortSignal.timeout(8000) });
      const j = r.ok ? ((await r.json()) as { lat: string; lon: string; display_name: string }[]) : [];
      geoOnbellek.set(s, j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon), display_name: j[0].display_name } : null);
    } catch { return hata("Konum servisi yanıt vermedi.", 503); }
  }
  const d = geoOnbellek.get(s);
  return d ? { status: 200, json: { status: "success", data: d } } : hata("Konum tespit edilemedi.", 404);
}

/** POST /api/route-planner/osrm — karayolu güzergâhı (OSRM) */
export async function osrm(body: Record<string, unknown>) {
  const c = Array.isArray(body.coordinates) ? (body.coordinates as unknown[]) : [];
  const ok = c.length >= 2 && c.length <= 26 && c.every((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === "number" && isFinite(x)) && Math.abs(p[0] as number) <= 180 && Math.abs(p[1] as number) <= 90);
  if (!ok) return hata("Geçersiz koordinat listesi.", 422, { coordinates: ["Geçersiz koordinat listesi."] });
  const yol = (c as [number, number][]).map(([lng, lat]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(";");
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${yol}?overview=${body.geometry ? "full" : "false"}&geometries=geojson&steps=false`, { signal: AbortSignal.timeout(10000) });
    const j = r.ok ? await r.json() : null;
    const rt = j?.routes?.[0];
    if (!rt) return hata("Güzergâh hesaplanamadı.", 502);
    return { status: 200, json: { status: "success", data: {
      distance_km: r2(rt.distance / 1000), duration_seconds: Math.round(rt.duration), geometry: body.geometry ? rt.geometry : null,
      legs: (rt.legs ?? []).map((l: { distance: number; duration: number }) => ({ distance_km: r2(l.distance / 1000), duration_seconds: Math.round(l.duration) })),
    } } };
  } catch { return hata("Güzergâh servisi yanıt vermedi.", 502); }
}

/** PATCH /api/route-planner/settings */
export async function ayarGuncelle(u: U, body: Record<string, unknown>) {
  const y: Ayar = {};
  if ("optimization" in body) { if (!(ALGO as readonly string[]).includes(String(body.optimization))) return hata("Geçersiz optimizasyon.", 422, { optimization: ["Geçersiz optimizasyon."] }); y.optimization = String(body.optimization); }
  if ("preferred_vehicle_id" in body) {
    const v = body.preferred_vehicle_id ? Number(body.preferred_vehicle_id) : null;
    if (v && !(await araclar(u)).some((x) => x.id === v)) return hata("Seçilen araç bulunamadı.", 422, { preferred_vehicle_id: ["Seçilen araç bulunamadı."] });
    y.preferred_vehicle_id = v;
  }
  await ayarYaz(u, y);
  return { status: 200, json: { status: "success", data: await ayarGetir(u) } };
}

/* ───────── Planlar ───────── */

const planKosul = (u: U, id?: number) => and(eq(P.tenantId, u.tenantId), u.can("route_planner.view_all") ? undefined : eq(P.userId, u.id), id ? eq(P.id, id) : undefined);

export async function planListe(u: U, q: Record<string, string>) {
  const per = Math.min(100, Math.max(1, Number(q.per_page) || 20)), page = Math.max(1, Number(q.page) || 1);
  const [{ n }] = await db.select({ n: count() }).from(P).where(planKosul(u));
  const rows = await db.select().from(P).where(planKosul(u)).orderBy(desc(P.planDate), desc(P.id)).limit(per).offset((page - 1) * per);
  return { status: "success", data: rows.map((p) => ({ id: p.id, title: p.name, plan_date: p.planDate, stop_count: p.stops.length, total_distance_km: p.distanceKm != null ? Number(p.distanceKm) : null, total_duration_seconds: p.durationSec })), pagination: { total: Number(n), per_page: per, current_page: page, last_page: Math.max(1, Math.ceil(Number(n) / per)) } };
}

export async function planGetir(u: U, id: number) {
  const [p] = await db.select().from(P).where(planKosul(u, id));
  if (!p) return null;
  const arac = p.vehicleId ? (await araclar(u)).find((v) => v.id === p.vehicleId) ?? { id: p.vehicleId, label: `#${p.vehicleId}` } : null;
  return {
    id: p.id, title: p.name, plan_date: p.planDate, notes: p.notes, optimization: p.algorithm,
    start: { lat: p.startLat, lng: p.startLng, label: p.startLabel }, vehicle: arac,
    stops: p.stops, stop_count: p.stops.length, total_distance_km: p.distanceKm != null ? Number(p.distanceKm) : null, total_duration_seconds: p.durationSec,
    created_at: p.createdAt,
  };
}

export async function planKaydet(u: U, b: Record<string, unknown>) {
  const e: Record<string, string[]> = {};
  const tarih = typeof b.plan_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.plan_date) && !isNaN(Date.parse(b.plan_date)) ? b.plan_date : null;
  if (!tarih) e.plan_date = ["Geçerli bir tarih giriniz."];
  const baslik = typeof b.title === "string" ? b.title.trim().slice(0, 200) : "";
  if (typeof b.title === "string" && b.title.trim().length > 200) e.title = ["Başlık en fazla 200 karakter olabilir."];
  const not = typeof b.notes === "string" ? b.notes.trim() : "";
  if (not.length > 2000) e.notes = ["Notlar en fazla 2000 karakter olabilir."];
  const lat = Number(b.start_lat), lng = Number(b.start_lng);
  if (b.start_lat == null || isNaN(lat) || Math.abs(lat) > 90 || b.start_lng == null || isNaN(lng) || Math.abs(lng) > 180) e.start_lat = ["Başlangıç konumu geçersiz."];
  const ham = Array.isArray(b.stops) ? (b.stops as Record<string, unknown>[]) : [];
  if (!ham.length) e.stops = ["En az bir durak gereklidir."];
  if (ham.length > 100) e.stops = ["En fazla 100 durak kaydedilebilir."];
  const arac = b.vehicle_id ? Number(b.vehicle_id) : null;
  if (arac && !(await araclar(u)).some((v) => v.id === arac)) e.vehicle_id = ["Seçilen araç bulunamadı."];
  const stops: RotaDurak[] = ham.map((s, i) => ({
    id: i + 1, company_id: s.company_id ? Number(s.company_id) : null, branch_id: s.branch_id ? Number(s.branch_id) : null,
    label: String(s.label ?? "—").slice(0, 255), address: s.address ? String(s.address).slice(0, 500) : null, city: s.city ? String(s.city) : null, district: s.district ? String(s.district) : null,
    latitude: Number(s.latitude), longitude: Number(s.longitude),
    work_orders: Array.isArray(s.work_orders) ? (s.work_orders as { id: unknown; number: unknown }[]).map((w) => ({ id: Number(w.id), number: String(w.number ?? "") })) : [],
    distance_km: s.distance_km != null && !isNaN(Number(s.distance_km)) ? Number(s.distance_km) : null,
  }));
  if (stops.some((s) => isNaN(s.latitude) || isNaN(s.longitude))) e.stops = ["Durak koordinatları geçersiz."];
  if (Object.keys(e).length) return hata(Object.values(e)[0][0], 422, e);
  const km = b.total_distance_km != null && !isNaN(Number(b.total_distance_km)) ? r2(Number(b.total_distance_km)) : null;
  const sn = b.total_duration_sec != null && !isNaN(Number(b.total_duration_sec)) ? Math.round(Number(b.total_duration_sec)) : null;
  const [p] = await db.insert(P).values({
    tenantId: u.tenantId, userId: u.id, name: baslik || null, planDate: tarih, notes: not || null, startLat: lat, startLng: lng,
    startLabel: typeof b.start_label === "string" ? b.start_label.slice(0, 200) : null, algorithm: algoSec(b.algorithm), vehicleId: arac, stops,
    distanceKm: km != null ? String(km) : null, durationSec: sn, durationMin: sn != null ? Math.round(sn / 60) : null,
  }).returning();
  await audit({ tenantId: u.tenantId, entityType: "route_plan", entityId: p.id, action: "created", actorUserId: u.id, meta: { stops: stops.length } });
  return { status: 201, json: { status: "success", message: "Plan kaydedildi.", data: await planGetir(u, p.id) } };
}

export async function planSil(u: U, id: number) {
  const [p] = await db.select({ id: P.id }).from(P).where(planKosul(u, id));
  if (!p) return hata("Plan bulunamadı.", 404);
  await db.delete(P).where(eq(P.id, id));
  await audit({ tenantId: u.tenantId, entityType: "route_plan", entityId: id, action: "deleted", actorUserId: u.id });
  return { status: 200, json: { status: "success", message: "Plan silindi." } };
}

const trTarih = (d: string | null) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "");
const sureEtiket = (sn: number | null) => { if (!sn) return ""; const m = Math.round(sn / 60); if (m < 60) return `${m} dk`; const h = Math.floor(m / 60), r = m % 60; return r === 0 ? `${h} sa` : `${h} sa ${r} dk`; };
type Plan = NonNullable<Awaited<ReturnType<typeof planGetir>>>;
export const haritaLinki = (p: Plan) => {
  if (!p.stops.length || p.start.lat == null) return null;
  const son = p.stops[p.stops.length - 1], ara = p.stops.slice(0, -1).map((s) => `${s.latitude},${s.longitude}`);
  return "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(`${p.start.lat},${p.start.lng}`) + "&destination=" + encodeURIComponent(`${son.latitude},${son.longitude}`) + (ara.length ? "&waypoints=" + encodeURIComponent(ara.join("|")) : "") + "&travelmode=driving";
};

/** GET /api/route-planner/plans/{id}/share — WhatsApp paylaşım bağlantısı */
export async function planPaylas(u: U, id: number) {
  const p = await planGetir(u, id);
  if (!p) return hata("Plan bulunamadı.", 404);
  const satirlar = [`🗺️ ${p.title || `Plan #${p.id}`}`, `📅 ${trTarih(p.plan_date)}`, `📍 Başlangıç: ${p.start.label || "Konum"}`, "",
    ...p.stops.map((s, i) => `${i + 1}. ${s.label}${s.district || s.city ? ` (${[s.district, s.city].filter(Boolean).join(", ")})` : ""}`)];
  if (p.total_distance_km) satirlar.push("", `Toplam: ${p.total_distance_km} km${p.total_duration_seconds ? ` · ${sureEtiket(p.total_duration_seconds)}` : ""}`);
  const link = haritaLinki(p);
  if (link) satirlar.push("", `Google Maps: ${link}`);
  const text = satirlar.join("\n");
  return { status: 200, json: { status: "success", data: { text, maps_url: link, whatsapp_url: `https://wa.me/?text=${encodeURIComponent(text)}` } } };
}

/** Plan PDF'i (POST export-pdf → download_url) */
export async function planPdf(u: U, id: number) {
  const p = await planGetir(u, id);
  if (!p) return null;
  const brand = await pdfBrand(u.tenantId);
  const satir = (k: string, v: string) => `<tr><th style="text-align:left;width:30%;background:#f3f4f6;padding:4px 6px;border:1px solid #d1d5db">${esc(k)}</th><td style="padding:4px 6px;border:1px solid #d1d5db">${esc(v)}</td></tr>`;
  const body = `
<table style="width:100%;border-collapse:collapse;margin-bottom:8px">
${satir("Plan", p.title || `Plan #${p.id}`)}${satir("Tarih", trTarih(p.plan_date))}${satir("Başlangıç", p.start.label || `${p.start.lat}, ${p.start.lng}`)}
${p.vehicle ? satir("Araç", p.vehicle.label) : ""}${satir("Durak", String(p.stops.length))}
${p.total_distance_km ? satir("Karayolu", `${p.total_distance_km} km${p.total_duration_seconds ? ` · ${sureEtiket(p.total_duration_seconds)}` : ""}`) : ""}
${p.notes ? satir("Notlar", p.notes) : ""}
</table>
<table style="width:100%;border-collapse:collapse">
<thead><tr style="background:#1e3a8a;color:#fff"><th style="padding:4px;border:1px solid #1e3a8a;width:6%">#</th><th style="padding:4px;border:1px solid #1e3a8a;text-align:left">Firma / Şube</th><th style="padding:4px;border:1px solid #1e3a8a;text-align:left">Adres</th><th style="padding:4px;border:1px solid #1e3a8a;width:14%">İş Emri</th><th style="padding:4px;border:1px solid #1e3a8a;width:10%">Mesafe</th></tr></thead>
<tbody>${p.stops.map((s, i) => `<tr><td style="padding:4px;border:1px solid #d1d5db;text-align:center">${i + 1}</td><td style="padding:4px;border:1px solid #d1d5db">${esc(s.label)}</td><td style="padding:4px;border:1px solid #d1d5db">${esc([s.address, s.district, s.city].filter(Boolean).join(", "))}</td><td style="padding:4px;border:1px solid #d1d5db;text-align:center">${esc(s.work_orders.map((w) => w.number).join(", "))}</td><td style="padding:4px;border:1px solid #d1d5db;text-align:right">${s.distance_km != null ? esc(s.distance_km) + " km" : ""}</td></tr>`).join("")}</tbody>
</table>`;
  const html = pdfShell({ title: "ROTA PLANI", docTitle: `Rota Planı ${p.id}`, brand, footer: `Rota Planı · ${esc(p.title || `Plan #${p.id}`)}`, body });
  return { pdf: await htmlToPdf(html), ad: `rota-plani-${p.id}.pdf` };
}

