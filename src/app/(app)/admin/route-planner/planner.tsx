"use client";

/* Orijinal /js/pages/route-planner.js (Alpine routePlanner) birebir React karşılığı.
   Harita Leaflet ile çizilir; orijinaldeki gibi window.L beklenir (kütüphane /vendor/leaflet altından yüklenir). */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { AlertDialog } from "@/components/ui/alert-dialog";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global { interface Window { L?: any } }

type Is = { id: number; number: string; status?: string };
type Durak = {
  group_key: string; company: { id: number | null; name: string }; branch: { id: number; name: string | null } | null;
  address: string | null; city: string | null; district: string | null; latitude: number; longitude: number;
  distance_km: number | null; cumulative_km?: number | null; from_origin_km?: number | null; work_order_count: number; work_orders: Is[];
  road_distance_km?: number; road_duration_min?: number;
};
type Uyari = { code: string; message?: string };
type Hedef = { key: string; company_id: number; branch_id: number | null; label: string };
type Firma = { id: number; name: string; city: string | null; district: string | null; konum_var: boolean; branches: { id: number; name: string; city: string | null; district: string | null }[] };
type Plan = { id: number; title: string | null; plan_date: string | null; stop_count: number; total_distance_km: number | null };
export type Boot = { savedLat: number | null; savedLon: number | null; savedLabel: string | null; preferredVehicleId: number | null; preferredDriverId: number | null; optimization: string; vehicles: { id: number; label: string }[]; initialStops: null };

const LEAFLET_JS = "/vendor/leaflet/leaflet.js", LEAFLET_CSS = "/vendor/leaflet/leaflet.css";
function leafletYukle() {
  if (typeof window === "undefined" || window.L || document.getElementById("dz-leaflet-js")) return;
  const l = document.createElement("link"); l.rel = "stylesheet"; l.href = LEAFLET_CSS; document.head.appendChild(l);
  const s = document.createElement("script"); s.id = "dz-leaflet-js"; s.src = LEAFLET_JS; s.async = true; document.head.appendChild(s);
}
const bugun = () => new Date().toLocaleDateString("sv-SE");
const formatDate = (d: string | null) => { if (!d) return ""; const [y, m, day] = d.split("-"); return `${day}.${m}.${y}`; };
const hataMetni = (json: { errors?: Record<string, string[]>; message?: string } | null, varsayilan: string) => {
  const e = json && json.errors;
  if (e && typeof e === "object") { const tum = Object.values(e).flat().map(String).filter(Boolean); if (tum.length) return Array.from(new Set(tum)).join(" "); }
  return (json && json.message) || varsayilan;
};
const notify = (message: string, type = "info") => (type === "error" ? toast.error(message) : type === "success" ? toast.success(message) : toast.info(message));
const H = (extra: Record<string, string> = {}) => ({ Accept: "application/json", ...extra });
async function apiGet(url: string) {
  const res = await fetch(url, { headers: H() });
  if (res.status === 429) throw new Error("Çok fazla istek gönderildi, lütfen biraz bekleyin.");
  return res.json();
}
const apiPatch = (url: string, body: unknown) => fetch(url, { method: "PATCH", headers: H({ "Content-Type": "application/json" }), body: JSON.stringify(body) }).then((r) => r.json());
const sureEtiket = (sn: number | null) => { if (!sn) return ""; const m = Math.round(sn / 60); if (m < 60) return `${m} dk`; const h = Math.floor(m / 60), rest = m % 60; return rest === 0 ? `${h} sa` : `${h} sa ${rest} dk`; };
const FV = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

export function RoutePlanner({ boot }: { boot: Boot }) {
  const [loading, setLoading] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [locationLabel, setLocationLabel] = useState("");
  const [stops, setStops] = useState<Durak[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [manualModal, setManualModal] = useState(false);
  const [manualCity, setManualCity] = useState("");
  const [manualDistrict, setManualDistrict] = useState("");
  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [manualError, setManualError] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeSuccess, setGeocodeSuccess] = useState(false);
  const [saveModal, setSaveModal] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [planDate, setPlanDate] = useState(bugun);
  const [planNotes, setPlanNotes] = useState("");
  const [planHata, setPlanHata] = useState<Record<string, string[]>>({});
  const [plansPanel, setPlansPanel] = useState(false);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loadedPlanId, setLoadedPlanId] = useState<number | null>(null);
  const [pdfBusy, setPdfBusy] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [rotaKusUcusu, setRotaKusUcusu] = useState(false);
  const [rotaHesaplaniyor, setRotaHesaplaniyor] = useState(false);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const [roadDurationSec, setRoadDurationSec] = useState<number | null>(null);
  const [removedKeys, setRemovedKeys] = useState<string[]>([]);
  const [algorithm, setAlgorithm] = useState(boot.optimization || "nearest_neighbor");
  const [vehicleId, setVehicleId] = useState<string>(boot.preferredVehicleId != null ? String(boot.preferredVehicleId) : "");
  const [warnings, setWarnings] = useState<Uyari[]>([]);
  const [mode, setMode] = useState<"work_orders" | "manual">("work_orders");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Firma[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState<Hedef[]>([]);
  const [cityList, setCityList] = useState<string[]>([]);
  const [districtList, setDistrictList] = useState<string[]>([]);
  const [silinecek, setSilinecek] = useState<number | null>(null);
  const [haritaSurum, setHaritaSurum] = useState(0);
  const [guncelSurum, setGuncelSurum] = useState(0);

  const vehicles = boot.vehicles || [];
  const activeStops = stops.filter((s) => !removedKeys.includes(s.group_key));
  const removedCount = removedKeys.length;
  const totalWorkOrders = stops.reduce((sum, s) => sum + (s.work_order_count || 0), 0);
  const roadDurationLabel = sureEtiket(roadDurationSec);

  /* Harita nesneleri ve güncel durum (Leaflet olay işleyicileri için) */
  const m = useRef<{ map: any; markers: any[]; routeLayer: any; userMarker: any; kullaniciOynatti: boolean; programatikHareket: boolean; gozcu: ResizeObserver | null; boyutZ: ReturnType<typeof setTimeout> | undefined; osrmAbort: AbortController | null; osrmZ: ReturnType<typeof setTimeout> | undefined; istekNo: number }>({ map: null, markers: [], routeLayer: null, userMarker: null, kullaniciOynatti: false, programatikHareket: false, gozcu: null, boyutZ: undefined, osrmAbort: null, osrmZ: undefined, istekNo: 0 });
  const son = useRef({ userLat, userLng, locationLabel, activeStops, selectedIndex, hoverIndex });
  useEffect(() => { son.current = { userLat, userLng, locationLabel, activeStops, selectedIndex, hoverIndex }; });
  const cities = useRef<Record<string, string[]> | null>(null);
  const aramaZ = useRef<ReturnType<typeof setTimeout>>(undefined);
  const aramaKap = useRef<HTMLDivElement>(null);

  async function sehirler() {
    if (cities.current) return cities.current;
    try { const res = await fetch("/data/turkey-cities.json", { headers: { Accept: "application/json" } }); cities.current = res.ok ? await res.json() : {}; } catch { cities.current = {}; }
    return cities.current!;
  }
  const refreshCityList = async () => setCityList(Object.keys(await sehirler()).sort());
  const refreshDistrictList = async (city: string) => { const c = await sehirler(); setDistrictList(city ? c[city] || [] : []); };

  /* init() */
  useEffect(() => {
    const x = m.current, az = aramaZ;
    leafletYukle();
    queueMicrotask(() => {
      refreshCityList();
      const lat = parseFloat(String(boot.savedLat)), lng = parseFloat(String(boot.savedLon));
      if (!isNaN(lat) && !isNaN(lng)) {
        setUserLat(lat); setUserLng(lng); setLocationLabel(boot.savedLabel || "Son konum");
        fetchStops({ lat, lng, label: boot.savedLabel || "Son konum" });
      }
    });
    return () => { x.gozcu?.disconnect(); x.map?.remove(); x.map = null; clearTimeout(x.osrmZ); clearTimeout(az.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function geocodeLocation(city: string, district: string) {
    if (!city) return;
    setGeocoding(true); setGeocodeSuccess(false); setManualError("");
    try {
      const query = district ? `${district} ${city}` : city;
      const res = await apiGet(`/api/route-planner/geocode?${new URLSearchParams({ q: query })}`);
      if (res?.status === "success" && res.data) { setManualLat(String(res.data.lat)); setManualLng(String(res.data.lng)); setGeocodeSuccess(true); }
      else setManualError(res && res.errors ? hataMetni(res, "Konum tespit edilemedi.") : "Konum tespit edilemedi.");
    } catch { setManualError("Konum servisi yanıt vermedi."); } finally { setGeocoding(false); }
  }
  function onCityChange(city: string) {
    setManualCity(city); setManualDistrict(""); setGeocodeSuccess(false); setManualLat(""); setManualLng("");
    refreshDistrictList(city); geocodeLocation(city, "");
  }
  function getLocation() {
    if (!navigator.geolocation) { setErrorMsg("Tarayıcınız konum özelliğini desteklemiyor."); return; }
    setLoading(true); setErrorMsg("");
    navigator.geolocation.getCurrentPosition((pos) => {
      const k = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: "GPS konumu" };
      setUserLat(k.lat); setUserLng(k.lng); setLocationLabel(k.label); onLocationReady(k);
    }, () => { setLoading(false); setErrorMsg("Konum alınamadı. Lütfen tarayıcı izinlerini kontrol edin veya manuel konum girin."); }, { timeout: 1e4, maximumAge: 6e4 });
  }
  async function openManualModal() {
    setManualLat(userLat !== null ? String(userLat) : ""); setManualLng(userLng !== null ? String(userLng) : "");
    setGeocodeSuccess(false); setManualError(""); setManualCity(""); setManualDistrict(""); setManualModal(true);
    await refreshCityList();
    if (locationLabel && !["GPS konumu", "Son konum"].includes(locationLabel)) {
      const c = await sehirler(), parts = locationLabel.split(",").map((s) => s.trim());
      const city = parts.length === 2 ? parts[1] : parts[0], district = parts.length === 2 ? parts[0] : "";
      if (c[city]) { setManualCity(city); await refreshDistrictList(city); if (district && c[city].includes(district)) setManualDistrict(district); setGeocodeSuccess(true); }
    }
  }
  function applyManualLocation() {
    const lat = parseFloat(manualLat), lng = parseFloat(manualLng);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) { setManualError(manualCity ? "Konum tespit edilemedi. Lütfen tekrar deneyin." : "Lütfen en az bir il seçin."); return; }
    const label = manualDistrict && manualCity ? `${manualDistrict}, ${manualCity}` : manualCity || "";
    setUserLat(lat); setUserLng(lng); setLocationLabel(label); setManualModal(false);
    onLocationReady({ lat, lng, label });
  }
  type K = { lat: number; lng: number; label: string };
  function onLocationReady(k: K) {
    if (mode === "manual") { if (selectedTargets.length > 0) computeManualRoute(k); else { setLoading(false); notify("Konum kaydedildi. Şimdi firmalardan durak ekleyin.", "info"); } }
    else fetchStops(k);
  }
  const mevcut = (): K | null => (userLat !== null && userLng !== null ? { lat: userLat, lng: userLng, label: locationLabel } : null);
  function onAlgorithmChange(a: string) {
    setAlgorithm(a);
    apiPatch("/api/route-planner/settings", { optimization: a }).catch(() => {});
    const k = mevcut();
    if (k) { if (mode === "manual") computeManualRoute(k, a); else fetchStops(k, a); }
  }
  function onVehicleChange(v: string) { setVehicleId(v); apiPatch("/api/route-planner/settings", { preferred_vehicle_id: v || null }).catch(() => {}); }
  function switchMode(yeni: "work_orders" | "manual") {
    if (mode === yeni) return;
    setMode(yeni); setStops([]); setRemovedKeys([]); setRoadDistanceKm(null); setRoadDurationSec(null);
    const k = mevcut();
    if (yeni === "work_orders" && k) fetchStops(k);
    if (yeni === "manual" && k && selectedTargets.length > 0) computeManualRoute(k);
  }
  async function doCompanySearch(q0: string) {
    const q = q0.trim();
    if (q.length < 2) { setSearchResults([]); return; }
    setSearching(true); setSearchOpen(true);
    try { const json = await apiGet(`/api/route-planner/companies/search?${new URLSearchParams({ q, limit: "20", konumsuz: "1" })}`); setSearchResults(json?.data || []); }
    catch { setSearchResults([]); } finally { setSearching(false); }
  }
  function addTarget(company: Firma, branch: Firma["branches"][number] | null) {
    const key = branch ? `b_${branch.id}` : `c_${company.id}`;
    if (selectedTargets.some((t) => t.key === key)) { notify("Bu durak zaten ekli.", "info"); return; }
    const label = branch ? `${company.name} — ${branch.name}` : company.name;
    setSelectedTargets((t) => [...t, { key, company_id: company.id, branch_id: branch?.id || null, label }]);
    setSearchQuery(""); setSearchResults([]); setSearchOpen(false);
  }
  const removeTarget = (i: number) => setSelectedTargets((t) => t.filter((_, j) => j !== i));
  function clearTargets() { setSelectedTargets([]); setStops([]); setRemovedKeys([]); if (m.current.map) { m.current.map.remove(); m.current.map = null; } }
  async function computeManualRoute(k = mevcut(), algo = algorithm, hedefler = selectedTargets) {
    if (!k) { notify("Önce konumunuzu seçin.", "error"); return; }
    if (hedefler.length === 0) return;
    setLoading(true); setErrorMsg(""); setRoadDistanceKm(null); setRoadDurationSec(null);
    try {
      const payload = { lat: k.lat, lng: k.lng, label: k.label || null, algorithm: algo, targets: hedefler.map((t) => ({ company_id: t.company_id, branch_id: t.branch_id })) };
      const res = await fetch("/api/route-planner/manual", { method: "POST", headers: H({ "Content-Type": "application/json" }), body: JSON.stringify(payload) });
      const json = await res.json();
      if (res.ok && json.status === "success") { setStops(json.data || []); setWarnings(json.meta?.warnings || []); setRemovedKeys([]); haritayiKur(); }
      else setErrorMsg(hataMetni(json, "Rota hesaplanamadı."));
    } catch (e) { setErrorMsg((e as Error)?.message || "Sunucuya bağlanılamadı."); } finally { setLoading(false); }
  }
  async function fetchStops(k: K, algo = algorithm) {
    setLoading(true); setErrorMsg(""); setRoadDistanceKm(null); setRoadDurationSec(null);
    try {
      const json = await apiGet(`/api/route-planner?${new URLSearchParams({ lat: String(k.lat), lng: String(k.lng), label: k.label || "", algorithm: algo })}`);
      if (json?.status === "success") { setStops(json.data || []); setWarnings(json.meta?.warnings || []); setRemovedKeys([]); haritayiKur(); }
      else setErrorMsg(hataMetni(json, "Bir hata oluştu."));
    } catch (e) { setErrorMsg((e as Error)?.message || "Sunucuya bağlanılamadı."); } finally { setLoading(false); }
  }

  /* ───── Harita (Leaflet) ───── */
  const haritayiKur = () => setHaritaSurum((n) => n + 1);
  useEffect(() => { if (haritaSurum) haritaKurmayiDene(); }, [haritaSurum]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (guncelSurum) updateMap(); }, [guncelSurum]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { isaretcileriTazele(); }, [selectedIndex, hoverIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  function haritaKurmayiDene(kalan = 60) {
    if (typeof window.L === "undefined") {
      if (kalan <= 0) { console.warn("[rota] Leaflet yüklenemedi, harita kurulamadı."); return; }
      setTimeout(() => haritaKurmayiDene(kalan - 1), 50); return;
    }
    const kap = document.getElementById("route-map");
    if (!kap || kap.offsetParent === null || kap.offsetWidth === 0) { if (kalan <= 0) return; setTimeout(() => haritaKurmayiDene(kalan - 1), 50); return; }
    initMap();
  }
  const durakIkonu = (sira: number, toplam: number, vurgulu: boolean) => {
    const safe = String(parseInt(String(sira), 10) || ""), sinif = ["rp-pin"];
    if (sira === toplam) sinif.push("rp-pin--son");
    if (vurgulu) sinif.push("rp-pin--secili");
    return window.L.divIcon({ html: `<div class="${sinif.join(" ")}"><span class="rp-pin__body">${safe}</span></div>`, className: "", iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -16] });
  };
  const baslangicIkonu = () => window.L.divIcon({ html: '<div class="rp-baslangic"><div class="rp-baslangic__nabiz"></div><div class="rp-baslangic__nokta"></div></div>', className: "", iconSize: [18, 18], iconAnchor: [9, 9] });
  function userPopupHtml() {
    const el = document.createElement("div"), title = document.createElement("b");
    title.textContent = "Konumunuz"; el.appendChild(title);
    if (son.current.locationLabel) { el.appendChild(document.createElement("br")); const small = document.createElement("small"); small.textContent = son.current.locationLabel; el.appendChild(small); }
    return el;
  }
  function stopPopupHtml(stop: Durak) {
    const el = document.createElement("div"), name = document.createElement("b");
    name.textContent = stop.company?.name ?? "—"; el.appendChild(name);
    if (stop.branch?.name) { el.appendChild(document.createElement("br")); const bn = document.createElement("span"); bn.textContent = stop.branch.name; el.appendChild(bn); }
    if (stop.address) { el.appendChild(document.createElement("br")); const a = document.createElement("small"); a.textContent = stop.address; el.appendChild(a); }
    el.appendChild(document.createElement("br"));
    const dist = document.createElement("small"); dist.style.color = "#2563eb"; dist.textContent = (stop.distance_km ?? 0) + " km"; el.appendChild(dist);
    el.appendChild(document.createElement("br"));
    const wo = document.createElement("small"); wo.textContent = stop.work_order_count > 1 ? `${stop.work_order_count} iş emri` : stop.work_orders?.[0]?.number ?? ""; el.appendChild(wo);
    return el;
  }
  function haritayiCercevele(bounds: any, secenekler: Record<string, unknown> = {}) {
    const x = m.current;
    if (!x.map || x.kullaniciOynatti) return;
    x.programatikHareket = true;
    x.map.once("moveend zoomend", () => { x.programatikHareket = false; });
    x.map.fitBounds(bounds, { animate: false, ...secenekler });
  }
  function isaretEkle(list: Durak[]) {
    const x = m.current, L = window.L, toplam = list.length;
    list.forEach((stop, i) => {
      const marker = L.marker([stop.latitude, stop.longitude], { icon: durakIkonu(i + 1, toplam, false) }).addTo(x.map).bindPopup(stopPopupHtml(stop));
      marker.on("mouseover", () => setHoverIndex(i)); marker.on("mouseout", () => setHoverIndex(null));
      x.markers.push(marker);
    });
  }
  function initMap() {
    const kap = document.getElementById("route-map"), L = window.L, x = m.current, s = son.current;
    if (!kap || !L || s.userLat === null) return;
    x.gozcu?.disconnect(); x.gozcu = null;
    if (x.map) { x.map.remove(); x.map = null; }
    x.markers = []; x.routeLayer = null; x.kullaniciOynatti = false; x.programatikHareket = false;
    x.map = L.map("route-map", { zoomControl: true, zoomAnimation: false, markerZoomAnimation: false, fadeAnimation: false, zoomSnap: 1, wheelPxPerZoomLevel: 60, wheelDebounceTime: 20 }).setView([s.userLat, s.userLng], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19, minZoom: 6, keepBuffer: 3 }).addTo(x.map);
    const oynatma = () => { if (!x.programatikHareket) x.kullaniciOynatti = true; };
    x.map.on("dragstart", oynatma); x.map.on("zoomstart", oynatma);
    const uzaklik = () => kap.classList.toggle("rp-uzak", x.map.getZoom() < 10);
    x.map.on("zoomend", uzaklik); uzaklik();
    x.map.on("movestart zoomstart", () => kap.classList.add("rp-hareket")); x.map.on("moveend zoomend", () => kap.classList.remove("rp-hareket"));
    if (window.ResizeObserver) { x.gozcu = new ResizeObserver(() => { clearTimeout(x.boyutZ); x.boyutZ = setTimeout(() => { x.map?.invalidateSize({ animate: false }); }, 120); }); x.gozcu.observe(kap); }
    x.userMarker = L.marker([s.userLat, s.userLng], { icon: baslangicIkonu() }).addTo(x.map).bindPopup(userPopupHtml()).openPopup();
    const bounds: [number, number][] = [[s.userLat, s.userLng!]];
    isaretEkle(s.activeStops); s.activeStops.forEach((st) => bounds.push([st.latitude, st.longitude]));
    const olc = (kalan = 40) => { if ((kap.offsetWidth > 0 && kap.offsetHeight > 0) || kalan <= 0) { x.map.invalidateSize({ animate: false }); haritayiCercevele(L.latLngBounds(bounds), { padding: [50, 50], maxZoom: 13 }); return; } requestAnimationFrame(() => olc(kalan - 1)); };
    olc();
    scheduleRoadRoute();
  }
  function scheduleRoadRoute() {
    const x = m.current;
    clearTimeout(x.osrmZ);
    if (son.current.activeStops.length) setRotaHesaplaniyor(true);
    x.osrmZ = setTimeout(() => drawRoadRoute(), 350);
  }
  function rotaKatmaniYap(geometry: unknown) {
    const L = window.L;
    return L.featureGroup([
      L.geoJSON(geometry, { style: { color: "#1e3a8a", weight: 10, opacity: 0.22, className: "rp-rota-kilif" } }),
      L.geoJSON(geometry, { style: { color: "#2563eb", weight: 5, opacity: 0.95, className: "rp-rota-govde" } }),
      L.geoJSON(geometry, { style: { color: "#ffffff", weight: 3, opacity: 0.9, className: "rp-rota-akis" } }),
    ]);
  }
  function kusUcusuCiz() {
    const x = m.current, s = son.current;
    if (!x.map || !s.activeStops.length) return;
    const noktalar = [[s.userLat, s.userLng], ...s.activeStops.map((st) => [st.latitude, st.longitude])];
    if (x.routeLayer) x.map.removeLayer(x.routeLayer);
    x.routeLayer = window.L.polyline(noktalar, { color: "#94a3b8", weight: 3, opacity: 0.9, className: "rp-rota-kus" }).addTo(x.map);
    setRotaKusUcusu(true);
  }
  async function drawRoadRoute() {
    const x = m.current, s = son.current;
    if (!s.activeStops.length || !x.map) { setRotaHesaplaniyor(false); return; }
    const benim = ++x.istekNo, aktif = s.activeStops;
    const coordinates = [[s.userLng, s.userLat], ...aktif.map((st) => [st.longitude, st.latitude])];
    x.osrmAbort?.abort();
    const ac = (x.osrmAbort = new AbortController());
    const timer = setTimeout(() => ac.abort(), 12e3);
    try {
      const res = await fetch("/api/route-planner/osrm", { method: "POST", signal: ac.signal, headers: H({ "Content-Type": "application/json" }), body: JSON.stringify({ coordinates, geometry: true }) });
      clearTimeout(timer);
      if (!res.ok) { kusUcusuCiz(); return; }
      const json = await res.json();
      if (json?.status === "success" && json.data?.geometry) {
        if (x.routeLayer) x.map.removeLayer(x.routeLayer);
        setRotaKusUcusu(false);
        x.routeLayer = rotaKatmaniYap(json.data.geometry).addTo(x.map);
        haritayiCercevele(x.routeLayer.getBounds(), { padding: [50, 50], maxZoom: 13 });
        setRoadDistanceKm(json.data.distance_km); setRoadDurationSec(json.data.duration_seconds);
        const legs = Array.isArray(json.data.legs) ? json.data.legs : [];
        if (legs.length === aktif.length) {
          const harita = new Map(aktif.map((st, i) => [st.group_key, legs[i]]));
          setStops((list) => list.map((st) => { const l = harita.get(st.group_key); return l ? { ...st, road_distance_km: l.distance_km, road_duration_min: Math.round(l.duration_seconds / 60) } : st; }));
        }
      } else kusUcusuCiz();
    } catch (e) { if ((e as Error).name !== "AbortError") { console.warn("[rota] Güzergâh servisi hatası:", e); kusUcusuCiz(); } }
    finally { if (benim === x.istekNo) setRotaHesaplaniyor(false); }
  }
  function focusStop(stop: Durak, index: number) {
    setSelectedIndex(index);
    const x = m.current;
    if (x.map && x.markers[index]) {
      x.kullaniciOynatti = true; x.programatikHareket = true;
      x.map.once("moveend", () => { x.programatikHareket = false; });
      x.map.flyTo([stop.latitude, stop.longitude], 14, { animate: true });
      x.markers[index].openPopup();
    }
  }
  function removeStop(index: number) {
    const stop = activeStops[index];
    if (!stop) return;
    setRemovedKeys((k) => [...k, stop.group_key]); setSelectedIndex(null); setRoadDistanceKm(null); setGuncelSurum((n) => n + 1);
  }
  function resetStops() { setRemovedKeys([]); setRoadDistanceKm(null); setGuncelSurum((n) => n + 1); }
  function updateMap() {
    const x = m.current, L = window.L, s = son.current;
    if (!x.map || !L) return;
    x.markers.forEach((mk) => mk.remove()); x.markers = [];
    setHoverIndex(null); setRotaKusUcusu(false);
    if (x.routeLayer) { x.map.removeLayer(x.routeLayer); x.routeLayer = null; }
    const bounds = L.latLngBounds([[s.userLat, s.userLng]]);
    isaretEkle(s.activeStops); s.activeStops.forEach((st) => bounds.extend([st.latitude, st.longitude]));
    if (s.activeStops.length > 0) { x.kullaniciOynatti = false; haritayiCercevele(bounds, { padding: [60, 60], maxZoom: 13 }); }
    scheduleRoadRoute();
  }
  function isaretcileriTazele() {
    m.current.markers.forEach((mk, i) => {
      const vurgulu = selectedIndex === i || hoverIndex === i;
      const el = mk.getElement && mk.getElement(), pin = el && el.querySelector(".rp-pin");
      if (pin) pin.classList.toggle("rp-pin--secili", vurgulu);
      if (mk.setZIndexOffset) mk.setZIndexOffset(vurgulu ? 1e3 : 0);
    });
  }
  function rotayiSigdir() {
    const x = m.current, s = son.current;
    if (!x.map) return;
    x.kullaniciOynatti = false;
    const bounds = window.L.latLngBounds([[s.userLat, s.userLng]]);
    s.activeStops.forEach((st) => bounds.extend([st.latitude, st.longitude]));
    haritayiCercevele(bounds, { padding: [50, 50], maxZoom: 13 });
  }
  function haritaTamEkran() {
    const kap = document.querySelector(".rp-harita-kap");
    if (!kap) return;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    kap.requestFullscreen?.();
  }
  function openFullRoute() {
    if (!activeStops.length) return;
    const origin = `${userLat},${userLng}`, last = activeStops[activeStops.length - 1], destination = `${last.latitude},${last.longitude}`;
    const waypointList = activeStops.slice(0, -1).map((s) => `${s.latitude},${s.longitude}`);
    const url = "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(origin) + "&destination=" + encodeURIComponent(destination) + (waypointList.length ? "&waypoints=" + encodeURIComponent(waypointList.join("|")) : "") + "&travelmode=driving";
    window.open(url, "_blank", "noopener,noreferrer");
  }
  const googleMapsLink = (stop: Durak) => "https://www.google.com/maps/dir/?api=1&destination=" + stop.latitude + "," + stop.longitude + "&travelmode=driving";

  /* ───── Planlar ───── */
  function savePlanFlow() { setPlanTitle(locationLabel ? `${locationLabel} rotası` : ""); setPlanDate(bugun()); setPlanNotes(""); setPlanHata({}); setSaveModal(true); }
  async function confirmSavePlan() {
    setSavingPlan(true); setPlanHata({});
    try {
      const payload = {
        plan_date: planDate, title: planTitle || null, notes: planNotes || null, start_lat: userLat, start_lng: userLng, start_label: locationLabel || null,
        vehicle_id: vehicleId || null, algorithm, total_distance_km: roadDistanceKm, total_duration_sec: roadDurationSec,
        stops: activeStops.map((s) => ({ company_id: s.company?.id ?? null, branch_id: s.branch?.id ?? null, label: s.company?.name ?? "—", address: s.address ?? null, city: s.city ?? null, district: s.district ?? null, latitude: s.latitude, longitude: s.longitude, work_orders: s.work_orders ?? [], distance_km: s.distance_km })),
      };
      const res = await fetch("/api/route-planner/plans", { method: "POST", headers: H({ "Content-Type": "application/json" }), body: JSON.stringify(payload) });
      const json = await res.json();
      if (res.ok && json.status === "success") { setSaveModal(false); notify("Plan kaydedildi.", "success"); if (plansPanel) loadPlans(); }
      else if (res.status === 422 && json.errors && typeof json.errors === "object" && ["title", "plan_date", "vehicle_id", "notes"].some((k) => k in json.errors)) setPlanHata(json.errors);
      else notify(json.message || "Plan kaydedilemedi.", "error");
    } catch { notify("Plan kaydedilemedi.", "error"); } finally { setSavingPlan(false); }
  }
  async function loadPlans() {
    setPlansLoading(true);
    try { const json = await apiGet("/api/route-planner/plans?per_page=20"); setPlans(json?.data || []); } catch { setPlans([]); } finally { setPlansLoading(false); }
  }
  async function loadPlan(id: number) {
    setLoading(true); setErrorMsg(""); setWarnings([]);
    try {
      const json = await apiGet(`/api/route-planner/plans/${id}`);
      if (json?.status !== "success" || !json.data) { notify("Plan yüklenemedi.", "error"); return; }
      const plan = json.data;
      setUserLat(plan.start?.lat ?? null); setUserLng(plan.start?.lng ?? null); setLocationLabel(plan.start?.label || `Plan #${plan.id}`);
      setVehicleId(plan.vehicle?.id != null ? String(plan.vehicle.id) : ""); setAlgorithm(plan.optimization || algorithm);
      setStops((plan.stops || []).map((s: { id: number; company_id: number | null; branch_id: number | null; label: string; address: string | null; city: string | null; district: string | null; latitude: number; longitude: number; distance_km: number | null; work_orders: Is[] }) => ({
        group_key: "plan_" + s.id, company: { id: s.company_id, name: s.label || "—" }, branch: s.branch_id ? { id: s.branch_id, name: null } : null,
        address: s.address, city: s.city, district: s.district, latitude: s.latitude, longitude: s.longitude, distance_km: s.distance_km, cumulative_km: null, from_origin_km: null,
        work_order_count: (s.work_orders ?? []).length, work_orders: s.work_orders ?? [],
      })));
      setRemovedKeys([]); setRoadDistanceKm(plan.total_distance_km ?? null); setRoadDurationSec(plan.total_duration_seconds ?? null);
      setLoadedPlanId(plan.id); setMode("manual"); setPlansPanel(false); haritayiKur();
    } catch { notify("Plan yüklenemedi.", "error"); } finally { setLoading(false); }
  }
  async function downloadPlanPdf(id: number) {
    setPdfBusy(id);
    try {
      const res = await fetch(`/api/route-planner/plans/${id}/export-pdf`, { method: "POST", headers: H({ "X-Loading-Blocking": "1" }) });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data?.download_url) { window.open(json.data.download_url, "_blank", "noopener,noreferrer"); notify("PDF hazırlandı.", "success"); }
      else notify(json?.message || "PDF üretilemedi.", "error");
    } catch { notify("PDF üretilemedi.", "error"); } finally { setPdfBusy(null); }
  }
  async function sharePlan(id: number) {
    try { const json = await apiGet(`/api/route-planner/plans/${id}/share`); if (json?.data?.whatsapp_url) window.open(json.data.whatsapp_url, "_blank", "noopener,noreferrer"); }
    catch { notify("Paylaşım linki üretilemedi.", "error"); }
  }
  async function deletePlan(id: number) {
    setSilinecek(null);
    try {
      const res = await fetch(`/api/route-planner/plans/${id}`, { method: "DELETE", headers: H() });
      if (res.ok) { setPlans((p) => p.filter((x) => x.id !== id)); notify("Plan silindi.", "success"); } else notify("Plan silinemedi.", "error");
    } catch { notify("Plan silinemedi.", "error"); }
  }

  /* @keydown.escape.window ve @click.outside */
  useEffect(() => {
    if (!manualModal && !saveModal) return;
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") { setManualModal(false); setManualError(""); setSaveModal(false); } };
    window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f);
  }, [manualModal, saveModal]);
  useEffect(() => {
    const f = (e: MouseEvent) => { if (aramaKap.current && !aramaKap.current.contains(e.target as Node)) { setSearchResults([]); setSearchOpen(false); } };
    document.addEventListener("click", f); return () => document.removeEventListener("click", f);
  }, []);

  const INP = "w-full border border-surface-200 rounded-lg px-3 py-2 text-sm bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-500 focus:border-brand-500";
  const gizli = (v: boolean) => (v ? undefined : { display: "none" });
  const err = (k: string) => (planHata[k] ? <p className="dz-field-error text-xs mt-1" aria-live="polite">{planHata[k][0]}</p> : null);

  return (
    <div data-form-hata="kendi">
      <div className="space-y-4">
        <div className="bg-surface-0 border border-surface-200 rounded shadow-sm p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[36px] leading-none text-blue-600 dark:text-blue-400" aria-hidden="true">map</i> Yol Planlayıcı </h1>
              <p className="text-text-muted mt-1 text-sm">Konumunuza göre iş emirleri optimize edilmiş rotayla sıralanır.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={getLocation} disabled={loading} className={`flex items-center gap-2 min-h-[44px] sm:min-h-0 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV} focus-visible:ring-offset-2`}> <i className="material-icons text-[18px]" aria-hidden="true">my_location</i> Konumumu Kullan </button>
              <button type="button" onClick={openManualModal} className={`flex items-center gap-2 min-h-[44px] sm:min-h-0 border border-surface-200 text-text-secondary hover:bg-surface-100 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV}`}> <i className="material-icons text-[18px]" aria-hidden="true">edit_location</i> Manuel Konum </button>
              <button type="button" onClick={() => { const v = !plansPanel; setPlansPanel(v); if (v) loadPlans(); }} aria-expanded={plansPanel} className={`flex items-center gap-2 min-h-[44px] sm:min-h-0 border border-surface-200 text-text-secondary hover:bg-surface-100 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV}`}> <i className="material-icons text-[18px]" aria-hidden="true">history</i> Geçmiş Planlar </button>
            </div>
          </div>
          <div className="mt-4 inline-flex rounded-lg border border-surface-200 p-1 bg-surface-50">
            {([["work_orders", "assignment", "İş Emirlerim"], ["manual", "business", "Firma Seç"]] as const).map(([k, ic, lb]) => (
              <button key={k} type="button" onClick={() => switchMode(k)} aria-pressed={mode === k} className={`${mode === k ? "bg-surface-0 shadow text-brand-600 dark:text-brand-400" : "text-text-secondary hover:text-text-primary"} px-3 py-1.5 min-h-[44px] sm:min-h-0 text-sm font-medium rounded-md transition-colors flex items-center gap-1.5 ${FV}`}> <i className="material-icons text-[16px]" aria-hidden="true">{ic}</i> {lb} </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div style={gizli(userLat !== null)} className="flex items-center gap-2 text-sm text-success-700">
              <i className="material-icons text-[16px]" aria-hidden="true">check_circle</i>
              <span> <span className="font-medium">{locationLabel || "Konum tespit edildi"}</span> — <span>{activeStops.length}</span> durak / <span>{totalWorkOrders}</span> iş emri </span>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="rp-algoritma" className="text-xs text-text-muted">Optimizasyon</label>
              <select id="rp-algoritma" value={algorithm} onChange={(e) => onAlgorithmChange(e.target.value)} className="text-xs border border-surface-200 rounded px-2 py-2 bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-500 focus:border-brand-500">
                <option value="haversine">Düz mesafe</option><option value="nearest_neighbor">Yakın komşu</option><option value="two_opt">2-opt (en iyi)</option>
              </select>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <label htmlFor="rp-arac-sec" className="text-xs text-text-muted">Araç</label>
              <select id="rp-arac-sec" value={vehicleId} onChange={(e) => onVehicleChange(e.target.value)} className="text-xs flex-1 min-w-0 border border-surface-200 rounded px-2 py-2 bg-surface-0 text-text-primary focus:ring-2 focus:ring-brand-500 focus:border-brand-500">
                <option value="">— Araç seç —</option>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </div>
          </div>
          <div style={gizli(!!errorMsg)} role="alert" className="mt-3 flex items-center gap-2 text-sm text-danger-700 dark:text-danger-500"> <i className="material-icons text-[16px]" aria-hidden="true">error</i> <span>{errorMsg}</span> </div>
          {warnings.map((w) => (
            <div key={w.code + (w.message ?? "")} className="mt-3 flex items-start gap-2 text-sm text-warning-700 bg-warning-50 border border-warning-500/30 rounded-lg p-3"> <i className="material-icons text-[18px] flex-shrink-0" aria-hidden="true">warning</i> <span>{w.message}</span> </div>
          ))}
        </div>

        <div style={gizli(mode === "manual")} className="bg-surface-0 border border-surface-200 rounded shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-text-primary text-sm flex items-center gap-2"> <i className="material-icons text-blue-600 text-[20px] dark:text-blue-400" aria-hidden="true">add_business</i> Ziyaret Edilecek Firmaları Seç </h2>
            <span className="text-xs text-text-muted">{selectedTargets.length + " durak seçildi"}</span>
          </div>
          <div className="relative" ref={aramaKap}>
            <div className="flex items-center gap-2 border border-surface-200 rounded-lg px-3 py-2 bg-surface-0">
              <i className="material-icons text-gray-500 dark:text-gray-400 text-[18px]" aria-hidden="true">search</i>
              <input type="search" value={searchQuery} onChange={(e) => { const v = e.target.value; setSearchQuery(v); clearTimeout(aramaZ.current); aramaZ.current = setTimeout(() => doCompanySearch(v), 300); }} onFocus={() => setSearchOpen(true)} placeholder="Firma adı, il veya ilçe ile ara..." aria-label="Firma ara" autoComplete="off" maxLength={120} className="flex-1 bg-transparent text-sm border-0 focus:ring-0 outline-none text-text-primary placeholder-gray-500 dark:placeholder-gray-400" />
              <span style={gizli(searching)} className="w-4 h-4 border-2 border-gray-200 border-b-blue-600 rounded-full animate-spin dark:border-gray-600" />
            </div>
            <div style={gizli(searchOpen && searchResults.length > 0)} className="absolute top-full left-0 right-0 mt-1 bg-surface-0 border border-surface-200 rounded-lg shadow-lg max-h-72 overflow-y-auto z-20">
              {searchResults.map((c) => (
                <div key={c.id}>
                  <button onClick={() => c.konum_var && addTarget(c, null)} disabled={!c.konum_var} title={c.konum_var ? "" : "Firmanın konumu girilmemiş; firma kartından konum ekleyin."} className="w-full text-left px-3 py-2 hover:bg-surface-100 border-b border-surface-200 disabled:cursor-not-allowed disabled:hover:bg-transparent">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1"><p className="text-sm font-medium text-text-primary truncate">{c.name}</p><p className="text-xs text-text-muted truncate">{[c.district, c.city].filter(Boolean).join(", ") || "Merkez"}</p></div>
                      <span style={gizli(c.konum_var)} className="text-xs text-brand-600 flex-shrink-0 dark:text-brand-400"> <i className="material-icons text-[14px] align-middle" aria-hidden="true">add</i> Ekle </span>
                      <span style={gizli(!c.konum_var)} className="text-xs text-text-muted flex-shrink-0"> <i className="material-icons text-[14px] align-middle" aria-hidden="true">location_off</i> Konum yok </span>
                    </div>
                  </button>
                  {c.branches.map((b) => (
                    <button key={b.id} onClick={() => addTarget(c, b)} className="w-full text-left pl-9 pr-3 py-1.5 hover:bg-surface-100 border-b border-surface-200">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-text-secondary truncate"> <i className="material-icons text-[12px] align-middle text-gray-500 dark:text-gray-400" aria-hidden="true">store</i> <span>{b.name}</span> </p>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{[b.district, b.city].filter(Boolean).join(", ")}</p>
                        </div>
                        <span className="text-xs text-brand-600 flex-shrink-0 dark:text-brand-400">+ Şube</span>
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <div style={gizli(searchOpen && searchQuery.length >= 2 && searchResults.length === 0 && !searching)} className="absolute top-full left-0 right-0 mt-1 bg-surface-0 border border-surface-200 rounded-lg shadow-lg p-3 text-sm text-text-muted z-20"> Sonuç bulunamadı. </div>
          </div>
          <div style={gizli(selectedTargets.length > 0)} className="mt-3">
            <div className="flex flex-wrap gap-2">
              {selectedTargets.map((t, i) => (
                <span key={t.key} className="inline-flex items-center gap-1.5 bg-brand-50 dark:bg-brand-900/30 text-brand-700 text-xs px-2 py-1 rounded-md dark:text-brand-300">
                  <span>{t.label}</span>
                  <button type="button" onClick={() => removeTarget(i)} aria-label={"Kaldır: " + t.label} className={`inline-flex items-center justify-center w-6 h-6 rounded text-blue-500 hover:text-red-500 dark:text-blue-400 ${FV}`}> <i className="material-icons text-[14px]" aria-hidden="true">close</i> </button>
                </span>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <button type="button" onClick={clearTargets} className={`min-h-[44px] sm:min-h-0 px-2 rounded text-xs text-gray-500 hover:underline dark:text-gray-400 ${FV}`}> Tümünü Temizle </button>
              <button type="button" onClick={() => computeManualRoute()} disabled={selectedTargets.length === 0 || userLat === null || loading} className={`flex items-center gap-2 min-h-[44px] sm:min-h-0 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV} focus-visible:ring-offset-2`}> <i className="material-icons text-[18px]" aria-hidden="true">route</i> Rotayı Hesapla </button>
            </div>
            <p style={gizli(userLat === null)} className="mt-2 text-xs text-warning-700"> Önce konumunuzu seçin (yukarıdan &quot;Konumumu Kullan&quot; veya &quot;Manuel Konum&quot;). </p>
          </div>
        </div>

        <div style={gizli(plansPanel)} className="bg-surface-0 border border-surface-200 rounded shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-text-primary">Kayıtlı Planlar</h2>
            <button type="button" onClick={() => setPlansPanel(false)} aria-label="Kayıtlı planları kapat" className={`inline-flex items-center justify-center w-11 h-11 rounded text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 ${FV}`}> <i className="material-icons text-[20px]" aria-hidden="true">close</i> </button>
          </div>
          <div style={gizli(plansLoading)} className="text-sm text-text-muted">Yükleniyor...</div>
          <div style={gizli(!plansLoading && plans.length === 0)} className="text-sm text-text-muted">Henüz kayıtlı plan yok.</div>
          <ul style={gizli(!plansLoading && plans.length > 0)} className="divide-y divide-surface-200 text-sm">
            {plans.map((p) => (
              <li key={p.id} className={`py-2.5 flex items-center gap-3 hover:bg-surface-100/40 rounded -mx-2 px-2 transition-colors ${loadedPlanId === p.id ? "bg-brand-50 dark:bg-brand-900/30" : ""}`}>
                <button type="button" onClick={() => loadPlan(p.id)} className={`min-w-0 flex-1 text-left rounded ${FV}`}>
                  <div className="font-medium text-text-primary truncate flex items-center gap-1.5"> <i className="material-icons text-blue-500 text-[14px] dark:text-blue-400" aria-hidden="true">place</i> <span>{p.title || "Plan #" + p.id}</span> </div>
                  <div className="text-xs text-text-muted mt-0.5">{formatDate(p.plan_date) + " · " + (p.stop_count ?? 0) + " durak · " + (p.total_distance_km ?? 0) + " km"}</div>
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); downloadPlanPdf(p.id); }} disabled={pdfBusy === p.id} className={`flex items-center gap-1 min-h-[44px] sm:min-h-0 text-brand-600 hover:text-brand-700 disabled:opacity-50 text-xs px-2 py-1 rounded hover:bg-brand-50 dark:text-brand-400 ${FV}`} title="PDF olarak indir" aria-label="Planı PDF olarak indir">
                  <i className="material-icons text-[16px]" aria-hidden="true" style={gizli(pdfBusy !== p.id)}>picture_as_pdf</i>
                  <i className="material-icons text-[16px] animate-spin" aria-hidden="true" style={gizli(pdfBusy === p.id)}>autorenew</i> PDF
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); sharePlan(p.id); }} className={`flex items-center gap-1 min-h-[44px] sm:min-h-0 text-success-700 hover:text-success-700 text-xs px-2 py-1 rounded hover:bg-success-50 ${FV}`} title="WhatsApp ile paylaş" aria-label="Planı WhatsApp ile paylaş"> <i className="material-icons text-[16px]" aria-hidden="true">share</i> Paylaş </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); setSilinecek(p.id); }} className="flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] sm:min-h-0 text-danger-700 hover:text-danger-700 text-xs px-2 py-1 rounded hover:bg-danger-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500" title="Sil" aria-label="Planı sil"> <i className="material-icons text-[16px]" aria-hidden="true">delete</i> </button>
              </li>
            ))}
          </ul>
        </div>

        <div style={gizli(loading)} className="bg-surface-0 border border-surface-200 rounded shadow-sm p-12 text-center">
          <div className="flex flex-col items-center gap-3"><div className="w-10 h-10 border-2 border-surface-200 border-b-brand-600 rounded-full animate-spin" /><p className="text-text-muted text-sm">İş emirleri yükleniyor...</p></div>
        </div>

        <div style={gizli(stops.length > 0 && !loading)} className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-surface-0 border border-surface-200 rounded shadow-sm overflow-hidden rp-harita-kap">
            <div id="route-map" className="w-full h-[70vh]" role="region" aria-label="Rota haritası" />
            <div className="rp-ozet" style={gizli(activeStops.length > 0)}>
              <div><span className="rp-ozet__deger">{activeStops.length}</span> <span className="rp-ozet__etiket">durak</span></div>
              <div style={gizli(!!roadDistanceKm)}><span className="rp-ozet__deger">{roadDistanceKm + " km"}</span> <span className="rp-ozet__etiket">karayolu</span></div>
              <div style={gizli(!!roadDurationSec)}><span className="rp-ozet__deger">{roadDurationLabel}</span> <span className="rp-ozet__etiket">sürüş</span></div>
              <div style={gizli(rotaKusUcusu)}><span className="rp-ozet__deger text-amber-700 dark:text-amber-400">≈</span> <span className="rp-ozet__etiket">kuş uçuşu</span></div>
            </div>
            <div className="rp-hesap" style={gizli(rotaHesaplaniyor)}>
              <span className="rp-hesap__ikon"><i className="material-icons text-[18px]" aria-hidden="true">route</i></span>
              <div className="rp-hesap__govde"><span className="rp-hesap__baslik">Rota hesaplanıyor</span><span className="rp-hesap__cubuk"><span /></span></div>
            </div>
            <div className="rp-arac-cubugu" style={gizli(activeStops.length > 0)}>
              <button type="button" className={`rp-arac ${FV}`} onClick={rotayiSigdir} title="Rotayı ekrana sığdır" aria-label="Rotayı ekrana sığdır"> <i className="material-icons text-[18px]" aria-hidden="true">center_focus_strong</i> </button>
              <button type="button" className={`rp-arac ${FV}`} onClick={haritaTamEkran} title="Tam ekran" aria-label="Haritayı tam ekran yap"> <i className="material-icons text-[18px]" aria-hidden="true">fullscreen</i> </button>
            </div>
          </div>
          <div className="bg-surface-0 border border-surface-200 rounded shadow-sm flex flex-col">
            <div className="px-4 py-3 border-b border-surface-200 flex items-center justify-between">
              <h2 className="font-semibold text-text-primary text-sm"> Duraklar (<span>{activeStops.length}</span>) </h2>
              <span className="text-xs text-text-muted">Optimize sıralı</span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-surface-200 max-h-96">
              {activeStops.map((stop, index) => (
                <div key={stop.group_key} className={`px-4 py-3 rp-liste-satiri ${selectedIndex === index ? "bg-brand-50 dark:bg-brand-900/30" : "hover:bg-surface-100"} ${hoverIndex === index ? "rp-liste-satiri--vurgu" : ""}`} onMouseEnter={() => setHoverIndex(index)} onMouseLeave={() => setHoverIndex(null)}>
                  <div className="flex items-start gap-3">
                    <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white cursor-pointer ${selectedIndex === index ? "bg-blue-600" : index === activeStops.length - 1 ? "bg-emerald-700" : "bg-gray-600 dark:bg-gray-500"}`} onClick={() => focusStop(stop, index)}>{index + 1}</div>
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => focusStop(stop, index)}>
                      <p className="text-sm font-medium text-text-primary truncate">{stop.company.name}</p>
                      <p style={gizli(!!stop.branch)} className="text-xs text-text-muted truncate">{stop.branch?.name}</p>
                      <p className="text-xs text-text-muted truncate">{[stop.district, stop.city].filter(Boolean).join(", ")}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400" title={"Düz mesafe (kuş uçuşu): " + (stop.distance_km ?? 0) + " km"}> <i className="material-icons text-[12px] align-middle" aria-hidden="true">straighten</i> <span>{(stop.distance_km ?? 0) + " km"}</span> </span>
                        <span style={gizli(stop.road_distance_km !== undefined)} className="text-xs font-semibold text-success-700" title="Karayolu mesafesi"> <i className="material-icons text-[12px] align-middle" aria-hidden="true">route</i> <span>{stop.road_distance_km + " km"}</span> <span style={gizli(!!stop.road_duration_min)} className="text-text-muted">· <span>{stop.road_duration_min + " dk"}</span> </span> </span>
                        <span style={gizli(stop.work_order_count > 1)} className="text-xs px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300"> <span>{stop.work_order_count + " iş emri"}</span> </span>
                        <span style={gizli(stop.work_order_count === 1)} className="text-xs px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300">{stop.work_orders[0]?.number}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <a href={googleMapsLink(stop)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={`inline-flex items-center justify-center w-9 h-9 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors rounded ${FV}`} title="Google Maps'te Aç" aria-label={stop.company.name + " konumunu Google Maps'te aç"}> <i className="material-icons text-[18px]" aria-hidden="true">open_in_new</i> </a>
                      <button type="button" onClick={(e) => { e.stopPropagation(); removeStop(index); }} className="inline-flex items-center justify-center w-9 h-9 text-gray-500 dark:text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-500" title="Rotadan Çıkar" aria-label={stop.company.name + " durağını rotadan çıkar"}> <i className="material-icons text-[18px]" aria-hidden="true">remove_circle_outline</i> </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-600 space-y-2">
              <div style={gizli(removedCount > 0)} className="flex items-center justify-between text-xs text-text-muted">
                <span><span>{removedCount}</span> durak çıkarıldı</span>
                <button type="button" onClick={resetStops} className={`min-h-[44px] sm:min-h-0 px-1 rounded text-blue-600 dark:text-blue-400 hover:underline font-medium ${FV}`}> Tümünü Geri Al </button>
              </div>
              <div style={gizli(!!roadDistanceKm)} className="flex items-center justify-center gap-1.5 text-xs text-text-muted">
                <i className="material-icons text-[14px] text-blue-500 dark:text-blue-400" aria-hidden="true">route</i> Karayolu: <span className="font-semibold text-blue-600 dark:text-blue-400">{roadDistanceKm + " km"}</span> <span style={gizli(!!roadDurationLabel)} className="text-text-muted">· <span>{roadDurationLabel}</span></span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={openFullRoute} disabled={activeStops.length === 0} className={`flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0 bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV} focus-visible:ring-offset-2`}> <i className="material-icons text-[18px]" aria-hidden="true">directions_car</i> Google Maps </button>
                <button type="button" onClick={savePlanFlow} disabled={activeStops.length === 0 || savingPlan} className={`flex items-center justify-center gap-2 min-h-[44px] sm:min-h-0 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV} focus-visible:ring-offset-2`}>
                  <i className="material-icons text-[18px]" aria-hidden="true" style={gizli(!savingPlan)}>save</i>
                  <i className="material-icons text-[18px] animate-spin" aria-hidden="true" style={gizli(savingPlan)}>autorenew</i> Plan Kaydet
                </button>
              </div>
            </div>
          </div>
        </div>

        <div style={gizli(!loading && userLat !== null && stops.length === 0)} className="bg-surface-0 border border-surface-200 rounded shadow-sm p-12 text-center">
          <i className="material-icons text-[64px] text-gray-500 dark:text-gray-400" aria-hidden="true">location_off</i>
          <p className="mt-4 text-text-muted">Koordinatlı aktif iş emri bulunamadı.</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Firmaların koordinat bilgilerini kontrol edin.</p>
        </div>
        <div style={gizli(userLat === null && !loading)} className="bg-surface-0 border border-surface-200 rounded shadow-sm p-12 text-center">
          <i className="material-icons text-[64px] text-gray-500 dark:text-gray-400" aria-hidden="true">my_location</i>
          <p className="mt-4 text-gray-600 dark:text-gray-300 font-medium">Başlamak için konumunuzu paylaşın</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Yukarıdaki &quot;Konumumu Kullan&quot; butonuna tıklayın.</p>
        </div>
      </div>

      {manualModal && createPortal(
        <div className="route-planner-manual-modal fixed inset-0 z-[9999] flex items-center justify-center bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) { setManualModal(false); setManualError(""); } }}>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="rp-konum-baslik">
            <h3 id="rp-konum-baslik" className="text-lg font-semibold text-text-primary mb-1">Konum Seç</h3>
            <p className="text-xs text-text-muted mb-4">İl ve ilçe seçimiyle konum tespit edilir.</p>
            <div className="space-y-3">
              <div>
                <label htmlFor="rp-il" className="block text-sm font-medium text-text-secondary mb-1">İl</label>
                <select id="rp-il" value={manualCity} onChange={(e) => onCityChange(e.target.value)} className={INP}>
                  <option value="">İl seçiniz</option>
                  {cityList.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="rp-ilce" className="block text-sm font-medium text-text-secondary mb-1">İlçe</label>
                <select id="rp-ilce" value={manualDistrict} onChange={(e) => { setManualDistrict(e.target.value); geocodeLocation(manualCity, e.target.value); }} disabled={!manualCity} className={`${INP} disabled:opacity-50 disabled:cursor-not-allowed`}>
                  <option value="">İlçe seçiniz</option>
                  {districtList.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div style={gizli(geocoding)} className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400"> <div className="w-4 h-4 border-2 border-blue-200 border-b-blue-600 rounded-full animate-spin dark:border-blue-700/50" /> <span>Konum tespit ediliyor...</span> </div>
              <div style={gizli(geocodeSuccess && !geocoding)} className="flex items-center gap-2 text-sm text-success-700"> <i className="material-icons text-[14px]" aria-hidden="true">check_circle</i> <span>Konum tespit edildi: <span>{(manualDistrict ? manualDistrict + ", " : "") + manualCity}</span></span> </div>
              <div style={gizli(!!manualError)} className="flex items-center gap-2 text-sm text-danger-700" role="alert"> <i className="material-icons text-[14px]" aria-hidden="true">error_outline</i> <span>{manualError}</span> </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => { setManualModal(false); setManualError(""); }} className={`flex-1 min-h-[44px] sm:min-h-0 border border-surface-200 text-text-secondary px-4 py-2 rounded-lg text-sm font-medium hover:bg-surface-100 transition-colors ${FV}`}> İptal </button>
              <button type="button" onClick={applyManualLocation} disabled={geocoding} className={`flex-1 min-h-[44px] sm:min-h-0 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV} focus-visible:ring-offset-2`}> Uygula </button>
            </div>
          </div>
        </div>, document.body)}

      {saveModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50" onClick={(e) => { if (e.target === e.currentTarget) setSaveModal(false); }}>
          <div id="rp-save-card" className="bg-white dark:bg-gray-800 rounded-xl shadow-xl p-6 w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="rp-kaydet-baslik">
            <div className="flex items-center justify-between mb-4">
              <h3 id="rp-kaydet-baslik" className="text-lg font-semibold text-text-primary">Plan Olarak Kaydet</h3>
              <button type="button" onClick={() => setSaveModal(false)} aria-label="Pencereyi kapat" className={`inline-flex items-center justify-center w-11 h-11 rounded text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 ${FV}`}> <i className="material-icons text-[20px]" aria-hidden="true">close</i> </button>
            </div>
            <div className="space-y-3">
              <div><label htmlFor="rp-plan-baslik" className="block text-sm font-medium text-text-secondary mb-1">Başlık</label><input id="rp-plan-baslik" type="text" name="title" value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} maxLength={200} placeholder="Örn: Ankara güneyi turu" autoComplete="off" className={`${INP} ${planHata.title ? "is-invalid" : ""}`} />{err("title")}</div>
              <div><label htmlFor="rp-plan-tarih" className="block text-sm font-medium text-text-secondary mb-1">Tarih</label><input autoComplete="off" id="rp-plan-tarih" type="date" name="plan_date" value={planDate} onChange={(e) => setPlanDate(e.target.value)} className={`${INP} ${planHata.plan_date ? "is-invalid" : ""}`} />{err("plan_date")}</div>
              <div>
                <label htmlFor="rp-plan-arac" className="block text-sm font-medium text-text-secondary mb-1">Araç (opsiyonel)</label>
                <select id="rp-plan-arac" name="vehicle_id" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className={`${INP} ${planHata.vehicle_id ? "is-invalid" : ""}`}>
                  <option value="">— Araç seç —</option>
                  {vehicles.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>{err("vehicle_id")}
              </div>
              <div><label htmlFor="rp-plan-not" className="block text-sm font-medium text-text-secondary mb-1">Notlar</label><textarea autoComplete="off" id="rp-plan-not" name="notes" value={planNotes} onChange={(e) => setPlanNotes(e.target.value)} rows={3} maxLength={2000} className={`${INP} ${planHata.notes ? "is-invalid" : ""}`} />{err("notes")}</div>
              <div className="text-xs text-text-muted bg-gray-50 dark:bg-gray-900/40 border border-gray-200 dark:border-gray-600 rounded-lg p-2 space-y-0.5">
                <div><span className="font-medium">Durak:</span> <span>{activeStops.length}</span></div>
                <div style={gizli(!!roadDistanceKm)}><span className="font-medium">Karayolu:</span> <span>{roadDistanceKm + " km"}</span> · <span>{roadDurationLabel}</span></div>
                <div><span className="font-medium">Başlangıç:</span> <span>{locationLabel || "Konum"}</span></div>
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => setSaveModal(false)} className={`flex-1 min-h-[44px] sm:min-h-0 border border-surface-200 text-text-secondary px-4 py-2 rounded-lg text-sm font-medium hover:bg-surface-100 transition-colors ${FV}`}> İptal </button>
              <button type="button" onClick={confirmSavePlan} disabled={savingPlan} className={`flex-1 min-h-[44px] sm:min-h-0 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FV} focus-visible:ring-offset-2`}> <span style={gizli(!savingPlan)}>Kaydet</span> <span style={gizli(savingPlan)}>Kaydediliyor...</span> </button>
            </div>
          </div>
        </div>, document.body)}

      <AlertDialog open={silinecek !== null} tone="danger" title="Silinsin mi?" text="Bu planı silmek istediğinize emin misiniz?" ok="Onayla" cancel="İptal"
        onOk={() => silinecek !== null && deletePlan(silinecek)} onCancel={() => setSilinecek(null)} />
    </div>
  );
}
