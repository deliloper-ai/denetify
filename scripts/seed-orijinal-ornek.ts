/**
 * Yerel geliştirme verisini fc.duzlem.io'daki örnek verilerle birebir aynı hâle getirir.
 * (ÖRNEK FİRMA, 3 departman, 3 ürün, D.26.00001–2, IE.26.00001, M.26.00001–5, topraklama taslağı, "aa" cihazı)
 * DİKKAT: kiracının iş verilerini siler. Giriş yapan yönetici hesabı (id en küçük personel) korunur.
 * Çalıştırma: npx tsx scripts/seed-orijinal-ornek.ts [tenantSlug]
 */
import TEKLIF_YAPI from "../src/db/veri/teklif-taslak/yapi.json";
import { config } from "dotenv";
config({ path: ".env.local" });
const STORAGE = path.resolve(process.env.STORAGE_DIR ?? "storage");
import { randomBytes } from "node:crypto";
import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { DEFAULT_DESIGN, type TemplateSchema } from "../src/lib/report-template/types";
import { bizimCevap, bizimSema } from "../src/lib/report-template/orijinal";
import RAPOR_ICERIK from "../src/db/veri/rapor-taslak-icerik.json";
import RAPOR_CEVAPLARI from "../src/db/veri/rapor-cevaplari.json";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const tok = () => randomBytes(24).toString("base64url");
const vcode = () => randomBytes(5).toString("hex").toUpperCase();
/* Rapor taslağı ve cevaplar: orijinalin kendi verisi (GET /api/report-templates/163 content, /api/reports/{4,5} filled_data).
   Bizim şema bu içerikten türetilir; içerik design.orijinal içinde olduğu gibi saklanır (düzenleyici/offline birebir). */
const schema: TemplateSchema = bizimSema(RAPOR_ICERIK as never, null);
const TASARIM = { ...DEFAULT_DESIGN, orijinal: RAPOR_ICERIK };
const M4_ANSWERS = () => bizimCevap(schema, RAPOR_CEVAPLARI["M.26.00004"] as never);
const M5_ANSWERS = () => bizimCevap(schema, RAPOR_CEVAPLARI["M.26.00005"] as never);

// Orijinal teklif taslağı metinleri (düz metin, _yetkili_ gibi değişkenler) — GET /api/offer-templates/1
const LETTER = "Sayın _yetkili_;\n\nPeriyodik muayene teklifimiz aşağıda bilgilerinize sunulmuştur.\n\nTeklifimizi uygun bulduğunuz takdirde, son sayfadaki onay bölümünü doldurduktan sonra tarafımıza iletmenizi rica eder, ihtiyaç duyabileceğiniz ek bilgiler için firmamızı aramanızdan duyacağımız memnuniyeti belirtir, çalışmalarınızda başarılar dileriz.\n\nSaygılarımızla.\n\n_hazirlayan_";
const TERMS = "Genel Şartlar:\n\n1. Bu teklif, teklif tarihinden itibaren 30 gün geçerlidir.\n2. Hizmet kapsamında belirtilmeyen ek talepler ayrıca fiyatlandırılır.\n3. Ödeme, fatura tarihinden itibaren 14 gün içinde tamamlanır.\n4. Muayene planlaması, karşılıklı mutabakat ile oluşturulur.\n5. Taraflar, gizlilik yükümlülüklerine ve ilgili mevzuata uygun hareket eder.";
const EPOSTA = "Sayın _yetkili_;\n\nTarafınızdan gelen talep doğrultusunda hazırlanan teklifimiz bilgilerinize sunulmuştur.\n\n_proposalDownloadUrl_\n\nİhtiyaç duyabileceğiniz ek bilgiler için firmamızı aramanızdan duyacağımız memnuniyeti belirtir, çalışmalarınızda başarılar dileriz.";
const NOTES = "1. Teklif, belirtilen geçerlilik tarihine kadar bağlayıcıdır.\n2. Ödeme, fatura tarihinden itibaren 14 gün içinde yapılır.\n3. Muayene planlaması karşılıklı mutabakat ile oluşturulur.";
const DESC = "Örnek hizmet kaydı. Fiyat ve içerik örnektir; düzenleyebilir ya da silebilirsiniz.";

async function main() {
  const slug = process.argv[2] ?? "demo";
  const c = await pool.connect();
  const one = async (sql: string, p: unknown[] = []) => (await c.query(sql, p)).rows[0];
  try {
    await c.query("begin");
    const { id: T } = await one("select id from tenants where slug=$1", [slug]);
    // orijinaldeki firma adı (PDF başlıkları, alt bilgiler, e-postalar bunu kullanır)
    await c.query("update tenants set name=$2 where id=$1", [T, "Örnek Mühendislik"]);
    // orijinal teklif PDF alt bilgisindeki firma iletişim bilgileri (Sistem Ayarları → Firma Bilgileri)
    await c.query(`insert into settings (tenant_id, key, value) values ($1, 'company_profile', $2::jsonb)
      on conflict (tenant_id, key) do update set value = settings.value || excluded.value`,
      [T, JSON.stringify({ name: "Örnek Mühendislik", address: "Örnek Mah. Örnek Sk. No:1, İstanbul", phone: "0000 000 00 00", email: "info@ornek.invalid" })]);
    // orijinal yüklenmiş firma logosu (Sistem Ayarları → Logo; etiketler, PDF başlıkları)
    {
      const rel = path.join(String(T), "logo", "firma-logosu.png");
      await mkdir(path.join(STORAGE, String(T), "logo"), { recursive: true });
      await copyFile(path.join(process.cwd(), "src", "db", "veri", "firma-logosu.png"), path.join(STORAGE, rel));
      const var_ = await one("select id from files where tenant_id=$1 and storage_path=$2", [T, rel]);
      const fid = var_?.id ?? (await one(`insert into files (tenant_id, owner_type, name, original_name, storage_path, mime, size, category, is_public)
        values ($1,'setting','logo.png','logo.png',$2,'image/png',$3,'logo',true) returning id`, [T, rel, (await stat(path.join(STORAGE, rel))).size])).id;
      await c.query("update settings set value = value || jsonb_build_object('logoFileId', $2::int) where tenant_id=$1 and key='company_profile'", [T, fid]);
    }
    const admin = await one("select id from users where tenant_id=$1 and kind='staff' and deleted_at is null order by id limit 1", [T]);
    const A = admin.id as number;
    const companyRole = await one("select id from roles where tenant_id=$1 and slug='company_manager'", [T]);

    // İş verilerini temizle (kimlikler 1'den başlasın)
    await c.query(`truncate table reports, report_devices, report_documentations, report_appeals, work_orders, work_order_items, work_order_staff,
      offers, offer_items, offer_templates, email_dispatches, companies, company_branches, company_contact_phones, sectors,
      products, product_documentations, documentations, report_templates, report_template_versions, report_template_devices, report_template_documentations,
      devices, device_assignees, device_events, vehicles, vehicle_logs, vehicle_fuel_logs, label_batches, labels, audit_logs, notifications,
      calendar_events, calendar_event_participants, route_plans, isg_contracts, leave_requests, files, number_sequences
      restart identity cascade`);
    await c.query("delete from departments where tenant_id=$1", [T]);
    await c.query("alter sequence departments_id_seq restart with 1");
    const others = (await c.query("select id from users where tenant_id=$1 and id<>$2", [T, A])).rows.map((r) => r.id);
    if (others.length) {
      await c.query("delete from sessions where user_id = any($1)", [others]);
      await c.query("delete from users where id = any($1)", [others]);
    }
    await c.query("update users set name='Sistem Yoneticisi', title=null where id=$1", [A]);
    // Orijinalde yetkili kullanıcının kimliği 2: sırayı yöneticiden sonraya çek
    const { m } = await one("select coalesce(max(id),0) as m from users");
    await c.query(`alter sequence users_id_seq restart with ${Number(m) + 1}`);

    // Departmanlar
    const dep: number[] = [];
    for (const [name, code, d] of [["Elektrik Muayene", "ORN-ELK", "elektrik muayene"], ["İş Sağlığı ve Güvenliği", "ORN-ISG", "iş sağlığı ve güvenliği"], ["Mekanik Muayene", "ORN-MEK", "mekanik muayene"]])
      dep.push((await one("insert into departments (tenant_id,name,code,description) values ($1,$2,$3,$4) returning id", [T, name, code, `Örnek departman: ${d} hizmetleri.`])).id);

    // Rapor taslağı
    const created = "2026-10-12T18:01:00+03:00";
    const tpl = await one(`insert into report_templates (tenant_id,name,inspection_type,draft_schema,draft_design,created_by,created_at,updated_at) values ($1,$2,'periodic',$3,$4,$5,$6,$6) returning id`,
      [T, "ALÇAK GERİLİM TOPRAKLAMA TESİSATI PERİYODİK KONTROL RAPORU", JSON.stringify(schema), JSON.stringify(TASARIM), A, created]);
    const ver = await one("insert into report_template_versions (tenant_id,template_id,version,schema,design,published_by,published_at) values ($1,$2,1,$3,$4,$5,$6) returning id",
      [T, tpl.id, JSON.stringify(schema), JSON.stringify(TASARIM), A, created]);
    await c.query("update report_templates set current_version_id=$1 where id=$2", [ver.id, tpl.id]);

    // Ürün & hizmetler
    const prod: number[] = [];
    for (const [name, d, price, min] of [["Elektrik Tesisatı Periyodik Kontrolü", 0, "1000", 120], ["Topraklama Ölçümü", 0, "750", 60], ["Yangın Algılama Sistemi Kontrolü", 1, "500", 90]] as const)
      prod.push((await one("insert into products (tenant_id,service_name,service_code,department_id,description,inspection_duration_min,price,tax_rate,control_period_months,default_report_template_id) values ($1,$2,$3,$4,$5,$6,$7,20,12,$8) returning id",
        [T, name, `ORN-00${prod.length + 1}`, dep[d], DESC, min, price, tpl.id])).id);

    // Firma + yetkili
    const at = (s: string) => `2026-12-07T${s}:00+03:00`;
    const co = await one(`insert into companies (tenant_id,name,trade_title,city,district,address,phone,email,tax_office,tax_number,created_at,updated_at)
      values ($1,'ÖRNEK FİRMA (silebilirsiniz)','ÖRNEK FİRMA (silebilirsiniz)','Örnek İl','Örnek İlçe','Örnek Mah. Örnek Sk. No:1','0000 000 00 00','ornek-firma@ornek.invalid','Örnek Vergi Dairesi','0000000000',$2,$2) returning id`, [T, at("11:38")]);
    const cu = await one("insert into users (tenant_id,kind,name,title,phone,role_id,company_id,panel_access,created_at,updated_at) values ($1,'company','Örnek Yetkili','Örnek Ünvan','0000 000 00 00',$2,$3,true,$4,$4) returning id", [T, companyRole.id, co.id, at("11:38")]);
    await c.query("insert into user_emails (tenant_id,user_id,email,is_primary) values ($1,$2,'ornek-yetkili@ornek.invalid',true)", [T, cu.id]);
    await c.query("insert into user_companies (user_id,company_id) values ($1,$2)", [cu.id, co.id]);

    // Teklif taslağı
    const ot = await one(`insert into offer_templates (tenant_id,name,cover_letter_html,terms_html,email_html,signature_html,customer_response_html,design,created_by,created_at,updated_at)
      values ($1,'Standart Teklif ve Sözleşme Formu',$2,$3,$4,'',$5,$6,$7,$8,$8) returning id`,
      [T, LETTER, TERMS, EPOSTA, "<p>{teklif_no} numaralı teklifi inceleyip aşağıdan onaylayabilir veya reddedebilirsiniz.</p>",
        JSON.stringify({ user_id: A, allow_customer_response: true, color_palette: {"primary": "#1d4ed8", "secondary": "#0f172a", "accent": "#16a34a", "text": "#111827", "background": "#ffffff"}, layout_config: TEKLIF_YAPI.layoutDefaults }), A, "2026-12-07T11:38:37+03:00"]);

    // Teklif D.26.00001 (onaylandı)
    const offer = await one(`insert into offers (tenant_id,no,company_id,contact_user_id,prepared_by,offer_date,valid_until,template_id,discount_type,discount_value,transport_cost,notes,status,subtotal,vat_total,total,public_token,sent_at,decided_at,created_at,updated_at)
      values ($1,'D.26.00001',$2,$3,$4,'2026-12-07','2027-01-06',$5,'percent',10,5000,$6,'approved',8825,1765,10590,$7,$8,$9,$10,$9) returning id`,
      [T, co.id, cu.id, A, ot.id, NOTES, tok(), at("15:10"), at("15:11"), "2026-12-07T15:08:01+03:00"]); // created_at: orijinalde 15:08 (oluşturuldu kaydı 15:08:01)
    const items = [[0, 3, "1000", "3000"], [1, 1, "750", "750"], [2, 1, "500", "500"]] as const;
    const names = ["Elektrik Tesisatı Periyodik Kontrolü", "Topraklama Ölçümü", "Yangın Algılama Sistemi Kontrolü"];
    for (const [i, [p, qty, up, lt]] of items.entries())
      await c.query("insert into offer_items (tenant_id,offer_id,product_id,name,period_months,quantity,unit_price,tax_rate,line_total,sort) values ($1,$2,$3,$4,12,$5,$6,20,$7,$8)", [T, offer.id, prod[p], names[p], qty, up, lt, i]);
    await c.query("insert into email_dispatches (tenant_id,entity_type,entity_id,recipients,subject,sent_by,tracking_token,sent_at) values ($1,'offer',$2,$3,'Teklif: D.26.00001',$4,$5,$6)",
      [T, offer.id, JSON.stringify(["ornek-yetkili@ornek.invalid"]), A, tok(), at("15:10")]);

    // İş emri IE.26.00001
    const wo = await one(`insert into work_orders (tenant_id,no,company_id,contact_user_id,offer_id,inspection_address,opened_on,start_at,end_at,status,progress,created_by,created_at,updated_at)
      values ($1,'IE.26.00001',$2,$3,$4,'Örnek Mah. Örnek Sk. No:1','2026-12-07','2026-12-08T08:00:00+03:00','2026-12-08T18:00:00+03:00','partial',20,$5,$6,$6) returning id`,
      [T, co.id, cu.id, offer.id, A, at("15:13")]);
    // Teklif geçmişi (orijinal 9 kayıt; müşteri e-postası/IP örnek değerlerle)
    const IP = "127.0.0.1", MAIL = "ornek-yetkili@ornek.invalid";
    const log = (action: string, time: string, o: { actor?: "user" | "customer" | "system"; before?: object; after?: object; meta?: object }) =>
      c.query("insert into audit_logs (tenant_id,actor_user_id,actor_type,actor_label,entity_type,entity_id,action,before,after,meta,ip,created_at) values ($1,$2,$3,$4,'offer',$5,$6,$7,$8,$9,$10,$11)",
        [T, (o.actor ?? "user") === "user" ? A : null, o.actor ?? "user", o.actor === "customer" ? MAIL : null, offer.id, action,
          o.before ? JSON.stringify(o.before) : null, o.after ? JSON.stringify(o.after) : null, o.meta ? JSON.stringify(o.meta) : null, IP, time]);
    const sec = (hm: string, s: number) => `2026-12-07T${hm}:${String(s).padStart(2, "0")}+03:00`;
    await log("created", sec("15:08", 1), {});
    for (const s of [10, 20, 30]) await log("updated", sec("15:08", s), { meta: { changed: ["subtotal", "discount_amount", "total"] } });
    await log("status_changed", sec("15:10", 1), { before: { status: "draft" }, after: { status: "sent" } });
    await log("email_sent", sec("15:10", 2), { meta: { recipients: [MAIL] } });
    await log("link_clicked", sec("15:11", 1), { actor: "customer" });
    await log("status_changed", sec("15:11", 2), { actor: "system", before: { status: "sent" }, after: { status: "approved" } });
    await log("approved", sec("15:11", 3), { actor: "customer" });
    await log("viewed", sec("15:11", 4), { actor: "customer" });
    await log("work_order_created", sec("15:13", 0), { meta: { workOrderId: wo.id, no: "IE.26.00001" } });
    const woi: number[] = [];
    for (const [i, [p, qty, up]] of items.entries())
      woi.push((await one("insert into work_order_items (tenant_id,work_order_id,product_id,name,period_months,quantity,unit_price,sort) values ($1,$2,$3,$4,12,$5,$6,$7) returning id", [T, wo.id, prod[p], names[p], qty, up, i])).id);
    await c.query("insert into work_order_staff (tenant_id,work_order_id,user_id,contract_no) values ($1,$2,$3,'111111111')", [T, wo.id, A]);
    await c.query("insert into email_dispatches (tenant_id,entity_type,entity_id,recipients,subject,sent_by,tracking_token,sent_at) values ($1,'work_order',$2,$3,'Raporlar: IE.26.00001',$4,$5,$6)",
      [T, wo.id, JSON.stringify(["ornek-yetkili@ornek.invalid"]), A, tok(), sec("15:20", 15)]);

    // Raporlar M.26.00001–5
    const rep: { item: number; p: number; user: number | null; status: string; serial?: string; loc?: string; answers?: Record<string, unknown> }[] = [
      { item: 0, p: 0, user: null, status: "pending" },
      { item: 0, p: 0, user: A, status: "filling" }, // orijinalde 11.12.2026 21:52'de başlatıldı
      { item: 0, p: 0, user: A, status: "filling" },
      { item: 1, p: 1, user: A, status: "filling", serial: "AAAA", loc: "1. KAT", answers: M4_ANSWERS() },
      { item: 2, p: 2, user: A, status: "completed", answers: M5_ANSWERS() },
    ];
    let rep5 = 0;
    for (const [i, r] of rep.entries()) {
      const done = r.status === "completed";
      const row = await one(`insert into reports (tenant_id,no,work_order_id,work_order_item_id,product_id,company_id,template_version_id,assigned_user_id,status,result,equipment_serial,equipment_location,
        inspection_at,report_date,next_inspection_date,answers,public_token,verify_code,started_at,completed_at,inspector_approved_at,approved_at,approved_by,sent_at,created_at,updated_at)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,($21::date + time '08:00') at time zone 'Europe/Istanbul',case when $21::date is null then null else '2026-12-07'::date end,($21::date + interval '1 year')::date,$19,$13,$14,$15,$16,$16,$16,$17,$18,'2026-12-07T15:13:08+03:00',$20) returning id`,
        [T, `M.26.0000${i + 1}`, wo.id, woi[r.item], prod[r.p], co.id, ver.id, r.user, r.status, done ? "suitable" : "pending", r.serial ?? null, r.loc ?? null, tok(), vcode(),
          r.status === "pending" ? null : at("15:14"), done ? at("15:18") : null, done ? A : null, done ? at("15:20") : null, JSON.stringify(r.answers ?? {}), ["2026-12-07T15:13:08+03:00", "2026-12-07T15:13:09+03:00", at("15:16"), at("15:15"), at("15:20")][i],
          // orijinal muayene tarihleri: 1 boş, 2 → 11.12.2026, 3 → 11.12.2026, 4 → 07.12.2026, 5 → 15.12.2026 (sonraki = +1 yıl)
          [null, "2026-12-11", "2026-12-11", "2026-12-07", "2026-12-15"][i]]);
      if (done) await c.query("insert into email_dispatches (tenant_id,entity_type,entity_id,recipients,subject,sent_by,tracking_token,sent_at) values ($1,'report',$2,$3,'Rapor: M.26.00005',$4,$5,$6)",
        [T, row.id, JSON.stringify(["ornek-yetkili@ornek.invalid"]), A, tok(), at("15:20")]);
      if (done) rep5 = row.id;
    }

    // İş emri işlem geçmişi (orijinal 7 satır). IP'ler belge aralığından örnek değerdir (RFC 3849), gerçek IP kopyalanmaz.
    // orijinal PDF: rapor tarihi 22.12.2026 (muayene 15.12.2026)
    await c.query("update reports set report_date = '2026-12-22' where id = $1", [rep5]);
    await c.query("update email_dispatches set meta = $1 where entity_type = 'work_order' and entity_id = $2", [JSON.stringify({ reportIds: [rep5] }), wo.id]);
    const IPA = "2001:db8::a1", IPB = "2001:db8::b2", IPC = "2001:db8::c3";
    const ev = (entity: string, id: number, action: string, actor: "user" | "customer", ip: string, time: string) =>
      c.query("insert into audit_logs (tenant_id,actor_user_id,actor_type,actor_label,entity_type,entity_id,action,ip,created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [T, actor === "user" ? A : null, actor, actor === "customer" ? MAIL : null, entity, id, action, ip, time]);
    await ev("work_order", wo.id, "created", "user", IPB, sec("15:13", 8));
    await ev("report", rep5, "pdf_opened", "user", IPB, sec("15:17", 34));
    await ev("report", rep5, "viewed", "customer", IPC, sec("15:19", 1));
    await ev("report", rep5, "viewed", "customer", IPC, sec("15:19", 3));
    await ev("report", rep5, "downloaded", "customer", IPC, sec("15:19", 5));
    await ev("report", rep5, "downloaded", "customer", IPC, sec("15:19", 8));
    await ev("report", rep5, "downloaded", "customer", IPB, sec("15:21", 15));
    await ev("report", rep5, "downloaded", "customer", IPA, sec("22:44", 55));

    // Teklif D.26.00002 (taslak; orijinalde 11.12.2026 21:46'da açıldı): Elektrik ×1, %3 iskonto
    const t2 = "2026-12-11T21:46:00+03:00";
    const offer2 = await one(`insert into offers (tenant_id,no,company_id,contact_user_id,prepared_by,offer_date,valid_until,template_id,discount_type,discount_value,transport_cost,notes,status,subtotal,vat_total,total,public_token,created_at,updated_at)
      values ($1,'D.26.00002',$2,$3,$4,'2026-12-11','2027-01-10',$5,'percent',3,0,null,'draft',970,194,1164,$6,$7,$7) returning id`,
      [T, co.id, cu.id, A, ot.id, tok(), t2]);
    await c.query("insert into offer_items (tenant_id,offer_id,product_id,name,period_months,quantity,unit_price,tax_rate,line_total,sort) values ($1,$2,$3,$4,12,1,1000,20,1000,0)", [T, offer2.id, prod[0], names[0]]);
    const s2 = (sn: number) => `2026-12-11T21:46:${String(sn).padStart(2, "0")}+03:00`;
    const log2 = (action: string, time: string, meta?: object) =>
      c.query("insert into audit_logs (tenant_id,actor_user_id,actor_type,entity_type,entity_id,action,meta,ip,created_at) values ($1,$2,'user','offer',$3,$4,$5,$6,$7)",
        [T, A, offer2.id, action, meta ? JSON.stringify(meta) : null, IP, time]);
    await log2("created", s2(1));
    for (const sn of [10, 20, 30]) await log2("updated", s2(sn), { changed: ["subtotal", "discount_amount", "total"] });

    // M.26.00002: orijinalde 11.12.2026 21:52'de doldurulmaya başlandı (şablon sürümü 3)
    const [r2] = (await c.query("select id from reports where tenant_id=$1 and no='M.26.00002'", [T])).rows;
    await c.query("update reports set started_at=$1, updated_at=$1 where id=$2", ["2026-12-11T21:52:00+03:00", r2.id]);
    await c.query("insert into audit_logs (tenant_id,actor_user_id,actor_type,entity_type,entity_id,action,meta,ip,created_at) values ($1,$2,'user','report',$3,'started',$4,$5,$6)",
      [T, A, r2.id, JSON.stringify({ version: 3 }), IP, "2026-12-11T21:52:00+03:00"]);

    // Bildirimler: orijinalde 08–12.12.2026 her gün 09:02'de zamanlanmış görevin ürettiği 2 hatırlatma (10 kayıt, hepsi okunmamış)
    const FIRMA = "ÖRNEK FİRMA (silebilirsiniz)";
    const durumY = (k: number) => (k === 0 ? "bugün" : `${k} gün gecikti`);
    const bildirimGunleri: [string, string, string][] = [["08", "22", ""], ["09", "21", ""], ["10", "22", ""], ["11", "20", "rapor-once"], ["12", "21", ""]];
    for (const [g, sn, sira] of bildirimGunleri) {
      const k = Number(g) - 8, zaman = `2026-12-${g}T09:02:${sn}+03:00`;
      const ie = [T, A, "reminder", "warning", "İş Emri Teslimi Hatırlatması", `IE.26.00001 — ${FIRMA} — ${durumY(k)} (08.12.2026)`, `/admin/work-orders/${wo.id}`, zaman];
      const rp = [T, A, "reminder", "warning", "Yazılacak Rapor Hatırlatması", `4 kayıt için vade yaklaşıyor. En yakını: M.26.00001 — ${FIRMA} — ${durumY(k)}.`, "/admin/reports", zaman];
      // Aynı saniyedeki iki kaydın orijinal listedeki sırası korunur (liste id'ye göre yeniden eskiye)
      for (const v of sira ? [ie, rp] : [rp, ie])
        await c.query("insert into notifications (tenant_id,user_id,type,level,title,body,url,created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)", v);
    }

    // İSG Katip sözleşmesi (orijinalde 1 kayıt, 07.12.2026'da içe aktarıldı). Firma ünvanı ve personel adı orijinaldeki gibi;
    // kişisel kimlik numaraları (SGK sicil, TC) kopyalanmaz: aynı uzunlukta örnek rakamlar (eş genişlikli yazıda yerleşim aynı).
    await c.query(`insert into isg_contracts (tenant_id,contract_no,status,company_title,sgk_no,city,worker_count,danger_class,nace_code,personnel_name,personnel_national_id,start_date,end_date,company_approved,personnel_approved,equipment,created_at,updated_at)
      values ($1,'28383269','ongoing',$2,$3,'İSTANBUL',3,'Az Tehlikeli',null,'FARUK CAN',$4,'2026-12-05','2027-04-04',false,false,$5,$6,$6)`,
      [T, "GELECEĞE DÖNÜŞ SPOR TURİZM DANIŞMANLIK VE GIDA LİMİTED ŞİRKETİ", "00000000000000000000000000", "00000000000", JSON.stringify({ Tesisat: 50 }), "2026-12-07T15:30:00+03:00"]);

    // Yol planlayıcı: orijinalde yöneticinin kayıtlı manuel konumu (routePlanner boot: savedLat/savedLon/savedLabel)
    await c.query(`update users set preferences = coalesce(preferences,'{}'::jsonb) || jsonb_build_object('route_planner', $2::jsonb) where id = $1`,
      [A, JSON.stringify({ lat: 39.0134902, lon: 30.4031955, label: "İhsaniye, Afyonkarahisar", optimization: "haversine" })]);

    // Cihaz "aa"
    await c.query("insert into devices (tenant_id,name,serial_number,usage_type,status,scan_token) values ($1,'aa','aa','field','active',$2)", [T, tok()]);

    // Numara sayaçları
    await c.query("insert into number_sequences (tenant_id,kind,year,last) values ($1,'offer',26,2),($1,'work_order',26,1),($1,'report',26,5)", [T]);
    await c.query("commit");
    console.log("Orijinal örnek veriler yüklendi.");
  } catch (e) {
    await c.query("rollback"); throw e;
  } finally { c.release(); await pool.end(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
