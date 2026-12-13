import { config } from "dotenv";
config({ path: ".env.local" });
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import * as schema from "../src/db/schema";
import { ALL_PERMISSIONS, ADMIN_PERMISSIONS, STAFF_PERMISSIONS, COMPANY_PERMISSIONS } from "../src/lib/auth/permission-catalog";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema, casing: "snake_case" });

/** Orijinal /api/leave-types (id, slug, ad, renk, ikon, ücretli, belge, yıllık üst sınır, talep üst sınırı, yıllıktan düşer, sıra, açıklama) */
const LEAVE_TYPES: [number, string, string, string, string, boolean, boolean, number | null, number | null, boolean, number, string | null][] = [
  [6, "annual", "Yıllık İzin", "#3b82f6", "event_available", true, false, null, 26, true, 10, null],
  [7, "paid", "Ücretli İzin", "#10b981", "paid", true, false, null, 10, false, 20, null],
  [8, "unpaid", "Ücretsiz İzin", "#6b7280", "money_off", false, false, null, null, false, 30, null],
  [9, "maternity", "Doğum İzni", "#ec4899", "child_care", true, true, 112, 112, false, 40, null],
  [10, "paternity", "Babalık İzni", "#0ea5e9", "family_restroom", true, true, 5, 5, false, 50, null],
  [11, "sick", "Hastalık İzni", "#f59e0b", "sick", true, true, null, null, false, 60, null],
  [12, "marriage", "Evlilik İzni", "#f97316", "celebration", true, true, 3, 3, false, 70, null],
  [13, "bereavement", "Vefat İzni", "#475569", "sentiment_very_dissatisfied", true, true, 3, 3, false, 80, null],
  [14, "excuse", "Mazeret İzni", "#a855f7", "help", true, false, 10, 3, false, 90, null],
  [1, "administrative", "İdari İzin", "#14b8a6", "work_history", true, false, null, null, false, 100, "İşverenin takdirine bağlı ücretli izin. Süre ve sayı işyeri politikasına göre belirlenir."],
  [2, "nursing", "Süt İzni", "#f472b6", "baby_changing_station", true, true, null, null, false, 110, "Doğum sonrası çocuk bir yaşına gelinceye kadar günde toplam 1,5 saat (4857 sayılı İş Kanunu md. 74); bu süre günlük çalışma süresinden sayılır. Günlük saat esaslı olduğundan gün limiti tanımlanmaz; kullanım şekli işyeri düzenine göre belirlenir."],
  [3, "military", "Askerlik İzni", "#65a30d", "military_tech", false, true, null, null, false, 120, "Askerlik hizmeti süresince iş sözleşmesi askıdadır; ücret ödenmez. Süre askerlik belgesine göre belirlenir. Ücret ve diğer haklar için işyeri politikasına göre."],
  [4, "travel", "Yol İzni", "#0891b2", "directions_car", false, false, null, 4, false, 130, "Yıllık izne bağlı yol izni; işçinin talebi halinde en çok 4 güne kadar, ücretsiz."],
  [5, "medical_report", "Raporlu İzin", "#ef4444", "medical_services", false, true, null, null, false, 140, "SGK uyumlu istirahat raporu ile kullanılan izin; süre rapordaki gün sayısına göre belirlenir. Rapor süresince işçiye SGK geçici iş göremezlik ödeneği öder; işverenin ek ücret ödemesi işyeri politikasına göre."],
];

const DEPARTMENTS = ["Elektrik", "Kaldırma ve İletme", "Basınçlı Kaplar", "Yangın", "Ortam Ölçümleri"];
const SECTORS = ["İmalat", "İnşaat", "Gıda", "Lojistik", "Sağlık", "Enerji", "Kimya", "Tekstil", "Otomotiv", "Diğer"];

async function main() {
  await db.insert(schema.permissions).values(ALL_PERMISSIONS)
    .onConflictDoUpdate({ target: schema.permissions.key, set: { name: sql`excluded.name`, groupKey: sql`excluded.group_key`, groupName: sql`excluded.group_name`, sort: sql`excluded.sort` } });
  console.log(`izin: ${ALL_PERMISSIONS.length}`);

  let [tenant] = await db.select().from(schema.tenants).where(eq(schema.tenants.slug, "demo"));
  if (!tenant) {
    [tenant] = await db.insert(schema.tenants).values({
      slug: "demo", name: "Demo Muayene Kuruluşu", plan: "business", userLimit: 10,
      subscriptionEndsAt: new Date(Date.now() + 365 * 86400_000),
    }).returning();
  }
  const T = tenant.id;

  const roleDefs = [
    // orijinal varsayılan roller (ad, slug, açıklama, varsayılan bayrağı)
    { slug: "admin", name: "Sistem Yöneticisi", scope: "staff", perms: ADMIN_PERMISSIONS, isSystem: true, isDefault: true, description: "Tüm sistem yetkilerine sahip kullanıcı. Sistem yönetimi, kullanıcı yönetimi ve tüm modüllere tam erişim." },
    { slug: "staff", name: "Personel", scope: "staff", perms: STAFF_PERMISSIONS, isDefault: true, description: "Sahada çalışan personel. Kendi raporları, iş emirleri, izin talepleri ve ortak dosya alanı." },
    { slug: "company_manager", name: "Firma Yetkilisi", scope: "company", perms: COMPANY_PERMISSIONS, isSystem: true, isDefault: true, description: "Firma adına işlem yapma yetkisi olan müşteri kullanıcısı. Kendi teklifleri ve firmasına ait raporları görür, uygunsuzluk durumunda itiraz açar." },
  ];
  const roleIds: Record<string, number> = {};
  for (const r of roleDefs) {
    let [row] = await db.select().from(schema.roles).where(and(eq(schema.roles.tenantId, T), eq(schema.roles.slug, r.slug)));
    if (!row) [row] = await db.insert(schema.roles).values({ tenantId: T, slug: r.slug, name: r.name, scope: r.scope, description: r.description, isSystem: r.isSystem ?? false, isDefault: r.isDefault ?? false }).returning();
    roleIds[r.slug] = row.id;
    await db.delete(schema.rolePermissions).where(eq(schema.rolePermissions.roleId, row.id));
    await db.insert(schema.rolePermissions).values(r.perms.map((k) => ({ roleId: row.id, permissionKey: k })));
    console.log(`rol ${r.name}: ${r.perms.length}`);
  }

  const existingDeps = await db.select().from(schema.departments).where(eq(schema.departments.tenantId, T));
  if (!existingDeps.length) await db.insert(schema.departments).values(DEPARTMENTS.map((name) => ({ tenantId: T, name })));
  const existingSectors = await db.select().from(schema.sectors).where(eq(schema.sectors.tenantId, T));
  if (!existingSectors.length) await db.insert(schema.sectors).values(SECTORS.map((name) => ({
    tenantId: T, name, slug: name.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/\s+/g, "-"),
  })));
  const existingLeave = await db.select().from(schema.leaveTypes).where(eq(schema.leaveTypes.tenantId, T));
  if (!existingLeave.length) {
    await db.insert(schema.leaveTypes).overridingSystemValue().values(LEAVE_TYPES.map(([id, slug, name, color, icon, isPaid, requiresDocument, maxPerYear, maxPerRequest, deductsAnnual, sort, description]) => ({
      id, tenantId: T, slug, name, color, icon, isPaid, requiresDocument, maxPerYear, maxPerRequest, deductsAnnual, sort, description,
    })));
    await db.execute(sql`alter table leave_types alter column id restart with 15`);
  }

  const existingTpl = await db.select().from(schema.offerTemplates).where(eq(schema.offerTemplates.tenantId, T));
  if (!existingTpl.length) await db.insert(schema.offerTemplates).values({
    tenantId: T, name: "Standart Teklif ve Sözleşme Formu",
    coverLetterHtml: "<p>Sayın <span data-var=\"yetkili_kisi\" class=\"rte-var\">{yetkili_kisi}</span>,</p><p><b>{firma_adi}</b> için talep ettiğiniz periyodik kontrol hizmetlerine ilişkin <b>{teklif_no}</b> numaralı teklifimizi bilgilerinize sunarız.</p><p>Teklifimiz {gecerlilik_tarihi} tarihine kadar geçerlidir.</p><p>Saygılarımızla,<br>{hazirlayan}</p>",
    termsHtml: "<h3>Genel Şartlar</h3><ol><li>Kontroller ilgili mevzuat ve standartlara uygun olarak yapılır.</li><li>Kontrol tarihi taraflarca birlikte belirlenir.</li><li>Raporlar kontrolü izleyen 5 iş günü içinde teslim edilir.</li><li>Ödeme, fatura tarihinden itibaren 30 gün içinde yapılır.</li></ol>",
    emailHtml: "<p>Sayın {yetkili_kisi},</p><p>{firma_adi} için hazırladığımız {teklif_no} numaralı teklifimizi aşağıdaki bağlantıdan inceleyip onaylayabilirsiniz:</p><p>{teklif_link}</p><p>{eposta_imzasi}</p>",
    signatureHtml: "<p>{hazirlayan}</p>",
    customerResponseHtml: "<p>{teklif_no} numaralı teklifi inceleyip aşağıdan onaylayabilir veya reddedebilirsiniz.</p>",
  });

  const email = process.env.SEED_ADMIN_EMAIL!;
  const [existing] = await db.select().from(schema.userEmails).where(and(eq(schema.userEmails.tenantId, T), eq(schema.userEmails.email, email)));
  if (!existing) {
    const [u] = await db.insert(schema.users).values({
      tenantId: T, kind: "staff", name: "Sistem Yöneticisi", roleId: roleIds.admin,
      passwordHash: await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD!, 11),
    }).returning();
    await db.insert(schema.userEmails).values({ tenantId: T, userId: u.id, email, isPrimary: true, verifiedAt: new Date() });
    console.log("yönetici oluşturuldu");
  }
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
