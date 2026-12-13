import "server-only";
import { and, asc, eq, ilike, inArray, isNotNull, isNull, ne, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { emailTaken, preparePassword } from "@/lib/users";
import { bicimle } from "@/lib/telefon";
import { storeFile } from "@/lib/storage";
import { isValidTCKN } from "@/lib/validators";
import { verifyPassword } from "@/lib/auth/password";

type U = { id: number; tenantId: number; userLimit?: number; canSensitive?: boolean };
export type UFResult = { success: boolean; message?: string; errors?: Record<string, string[]>; status?: number; data?: { id: number } };
export type UFEmail = { id?: number | null; email: string; type: string; is_primary: boolean };
export type UFUser = {
  id: number; name: string; phone: string; is_active: boolean; email: string; emails: UFEmail[];
  company_id: number | null; companies: { id: number; name: string }[]; referrer: { id: number; name: string; is_staff: boolean } | null; referred_by_user_id: number | null;
  /* personel (formType "user") */
  role_id?: number | null; departments?: { id: number; name: string }[]; tc_number?: string; occupation?: string; ministry_registration_number?: string;
  diploma_number?: string; diploma_date?: string; hire_date?: string;
};

const TYPE_IN: Record<string, "main" | "work" | "personal" | "billing"> = { primary: "main", work: "work", personal: "personal", billing: "billing" };
const TYPE_OUT: Record<string, string> = { main: "primary", work: "work", personal: "personal", billing: "billing" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Orijinal window.__USER_FORM_DATA__.user (düzenleme) */
export async function companyUserFormData(T: number, id: number, kind: "company" | "staff" = "company"): Promise<UFUser | null> {
  const u = schema.users;
  const [r] = await db.select().from(u).where(and(eq(u.id, id), eq(u.tenantId, T), eq(u.kind, kind), isNull(u.deletedAt)));
  if (!r) return null;
  const emails = await db.select().from(schema.userEmails).where(eq(schema.userEmails.userId, id)).orderBy(asc(schema.userEmails.id));
  const links = await db.select({ id: schema.companies.id, name: schema.companies.name }).from(schema.userCompanies)
    .innerJoin(schema.companies, eq(schema.companies.id, schema.userCompanies.companyId)).where(eq(schema.userCompanies.userId, id));
  if (r.companyId && !links.some((l) => l.id === r.companyId)) {
    const [c] = await db.select({ id: schema.companies.id, name: schema.companies.name }).from(schema.companies).where(eq(schema.companies.id, r.companyId));
    if (c) links.unshift(c);
  }
  links.sort((a, b) => (a.id === r.companyId ? -1 : b.id === r.companyId ? 1 : 0));
  let referrer: UFUser["referrer"] = null;
  if (r.referrerUserId) {
    const [x] = await db.select({ id: u.id, name: u.name, kind: u.kind }).from(u).where(and(eq(u.id, r.referrerUserId), eq(u.tenantId, T)));
    if (x) referrer = { id: x.id, name: x.name, is_staff: x.kind === "staff" };
  }
  const prim = emails.find((e) => e.isPrimary) ?? emails[0];
  return {
    id: r.id, name: r.name, phone: r.phone ?? "", is_active: r.isActive, email: prim?.email ?? "",
    emails: emails.map((e) => ({ id: e.id, email: e.email, type: TYPE_OUT[e.type] ?? "primary", is_primary: e.id === prim?.id })),
    company_id: r.companyId, companies: links, referrer, referred_by_user_id: r.referrerUserId,
    ...(kind === "staff" ? {
      role_id: r.roleId, departments: await db.select({ id: schema.departments.id, name: schema.departments.name }).from(schema.userDepartments)
        .innerJoin(schema.departments, eq(schema.departments.id, schema.userDepartments.departmentId)).where(eq(schema.userDepartments.userId, id)).orderBy(asc(schema.departments.name)),
      tc_number: r.nationalId ?? "", occupation: r.title ?? "", ministry_registration_number: r.ministryRegNo ?? "", diploma_number: r.diplomaNo ?? "",
      diploma_date: r.diplomaDate ?? "", hire_date: r.hireDate ?? "",
    } : {}),
  };
}

/** Orijinal personel formu: hassas alanlar (TC/diploma) yetkisizse boşaltılır */
export async function staffUserFormData(T: number, id: number, canSensitive: boolean) {
  const d = await companyUserFormData(T, id, "staff");
  if (d && !canSensitive) { d.tc_number = ""; d.diploma_number = ""; d.diploma_date = ""; }
  return d;
}

/** Orijinal GET /api/departments?is_active=1&search=&length= (TagMultiSelect) */
export async function departmentChoices(T: number, search: string, n: number) {
  const d = schema.departments;
  const s = search.trim();
  return db.select({ id: d.id, name: d.name }).from(d)
    .where(and(eq(d.tenantId, T), eq(d.isActive, true), isNull(d.deletedAt), s ? ilike(d.name, `%${s}%`) : undefined))
    .orderBy(asc(d.name)).limit(Math.min(50, Math.max(1, n)));
}

/** Orijinal GET /api/users/companies?search=&per_page= (TagMultiSelect, alt satırda telefon) */
export async function companyChoices(T: number, search: string, n: number) {
  const c = schema.companies;
  const s = search.trim();
  return db.select({ id: c.id, name: c.name, phone: c.phone }).from(c)
    .where(and(eq(c.tenantId, T), isNull(c.deletedAt), s ? or(ilike(c.name, `%${s}%`), ilike(c.phone, `%${s}%`)) : undefined))
    .orderBy(asc(c.name)).limit(Math.min(50, Math.max(1, n)));
}

/** Orijinal GET /api/users?is_staff=0|1&length=&search= (referans seçici) */
export async function referrerChoices(T: number, staff: boolean, search: string, n: number, exceptId?: number) {
  const u = schema.users;
  const s = search.trim();
  const rows = await db.select({ id: u.id, name: u.name, company_name: schema.companies.name }).from(u)
    .leftJoin(schema.companies, eq(schema.companies.id, u.companyId))
    .where(and(eq(u.tenantId, T), eq(u.kind, staff ? "staff" : "company"), isNull(u.deletedAt), s ? ilike(u.name, `%${s}%`) : undefined, exceptId ? ne(u.id, exceptId) : undefined))
    .orderBy(asc(u.name)).limit(Math.min(50, Math.max(1, n)));
  return rows.map((r) => ({ ...r, is_staff: staff }));
}

/** Orijinal POST /api/users/create ve POST /api/users/{id} (_method=PUT) + /company + /toggle-status — firma yetkilisi */
export async function saveCompanyUserForm(actor: U, id: number | null, fd: FormData): Promise<UFResult> {
  return saveUserForm(actor, "company", id, fd);
}

/** Aynı uçlar + /role — personel (formType "user") */
export async function saveStaffUserForm(actor: U, id: number | null, fd: FormData, opts?: { dryRun?: boolean }): Promise<UFResult> {
  return saveUserForm(actor, "staff", id, fd, opts?.dryRun);
}

async function saveUserForm(actor: U, kind: "company" | "staff", id: number | null, fd: FormData, dryRun = false): Promise<UFResult> {
  const staff = kind === "staff";
  const T = actor.tenantId;
  const errors: Record<string, string[]> = {};
  const add = (k: string, m: string) => (errors[k] ??= []).push(m);
  const name = String(fd.get("name") ?? "").trim();
  const phoneRaw = String(fd.get("phone") ?? "").trim();
  const isActive = String(fd.get("is_active") ?? "1") === "1";
  const password = String(fd.get("password") ?? ""), confirm = String(fd.get("password_confirmation") ?? "");
  const refId = Number(fd.get("referred_by_user_id")) || null;
  const companyIds = [...new Set(fd.getAll("company_ids[]").map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  const mainCompany = Number(fd.get("company_id")) || companyIds[0] || null;
  if (mainCompany && !companyIds.includes(mainCompany)) companyIds.unshift(mainCompany);

  if (!name) add("name", "Ad Soyad alanı zorunludur.");
  else if (name.length > 120) add("name", "Ad Soyad en fazla 120 karakter olabilir.");
  const phone = phoneRaw ? bicimle(phoneRaw) : "";
  if (phone && phone.replace(/\D/g, "").length < 10) add("phone", "Geçerli bir telefon numarası giriniz.");

  // E-postalar: emails[i][email|type|is_primary|id]
  const emails: UFEmail[] = [];
  for (let i = 0; fd.has(`emails[${i}][email]`); i++) {
    emails.push({ id: Number(fd.get(`emails[${i}][id]`)) || null, email: String(fd.get(`emails[${i}][email]`)).trim().toLowerCase(), type: String(fd.get(`emails[${i}][type]`) ?? "primary"), is_primary: fd.get(`emails[${i}][is_primary]`) === "1" });
  }
  if (!emails.length) add("emails", "En az bir e-posta adresi giriniz.");
  const seen = new Set<string>();
  for (const [i, e] of emails.entries()) {
    if (!EMAIL_RE.test(e.email)) add(`emails.${i}.email`, "Geçerli bir e-posta adresi giriniz.");
    else if (seen.has(e.email)) add(`emails.${i}.email`, "Aynı e-posta adresi birden fazla kez girilmiş.");
    else if (await emailTaken(T, e.email, id ?? undefined)) add(`emails.${i}.email`, `'${e.email}' adresi başka bir kullanıcıda kayıtlı.`);
    seen.add(e.email);
  }
  if (emails.length && !emails.some((e) => e.is_primary)) emails[0].is_primary = true;

  if (!staff && !id && !companyIds.length) add("company_id", "Firma alanı zorunludur.");
  // Personel: rol, departmanlar, ek bilgiler
  const roleId = Number(fd.get("role_id")) || null;
  const deptIds: number[] = [];
  for (let i = 0; fd.has(`department_ids[${i}]`); i++) { const n = Number(fd.get(`department_ids[${i}]`)); if (Number.isInteger(n) && n > 0) deptIds.push(n); }
  const dj = (k: string) => (fd.has(`data_json[${k}]`) ? String(fd.get(`data_json[${k}]`) ?? "").trim() : null);
  const tc = dj("tc_number"), diplomaNo = dj("diploma_number"), diplomaDate = dj("diploma_date"), occupation = dj("occupation");
  const regNo = fd.has("registration_number") ? String(fd.get("registration_number") ?? "").trim() : "";
  const hireDate = fd.has("hire_date") ? String(fd.get("hire_date") ?? "").trim() : "";
  if (staff) {
    if (roleId) {
      const [r] = await db.select({ id: schema.roles.id }).from(schema.roles).where(and(eq(schema.roles.id, roleId), eq(schema.roles.tenantId, T)));
      if (!r) add("role_id", "Seçilen rol geçersiz.");
    }
    if (deptIds.length) {
      const ok = await db.select({ id: schema.departments.id }).from(schema.departments).where(and(eq(schema.departments.tenantId, T), isNull(schema.departments.deletedAt), inArray(schema.departments.id, deptIds)));
      if (ok.length !== new Set(deptIds).size) add("department_ids", "Seçilen departman geçersiz.");
    }
    if (tc && !isValidTCKN(tc)) add("data_json.tc_number", "Geçerli bir TC Kimlik No giriniz.");
    if (occupation && occupation.length > 150) add("data_json.occupation", "Meslek / Unvan en fazla 150 karakter olabilir.");
    if (regNo.length > 100) add("registration_number", "Kayıt No en fazla 100 karakter olabilir.");
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    if (diplomaDate && !isoRe.test(diplomaDate)) add("data_json.diploma_date", "Geçerli bir tarih giriniz.");
    if (hireDate && !isoRe.test(hireDate)) add("hire_date", "Geçerli bir tarih giriniz.");
    else if (hireDate && hireDate > new Date().toISOString().slice(0, 10)) add("hire_date", "İşe giriş tarihi bugünden ileri olamaz.");
    if (id && id === actor.id && !isActive) add("is_active", "Kendi hesabınızı pasifleştiremezsiniz.");
  }
  if (companyIds.length) {
    const ok = await db.select({ id: schema.companies.id }).from(schema.companies).where(and(eq(schema.companies.tenantId, T), isNull(schema.companies.deletedAt), inArray(schema.companies.id, companyIds)));
    if (ok.length !== companyIds.length) add("company_id", "Seçilen firma geçersiz.");
  }
  let pwHash: string | undefined;
  if (!id && !password && !dryRun) add("password", "Şifre alanı zorunludur.");
  if (password && !dryRun) {
    if (password !== confirm) add("password_confirmation", "Şifreler eşleşmiyor.");
    const pw = await preparePassword(password);
    if (pw?.error) add("password", pw.error); else pwHash = pw?.hash;
  }
  let refType: string | null = null;
  if (refId) {
    const [r] = await db.select({ kind: schema.users.kind }).from(schema.users).where(and(eq(schema.users.id, refId), eq(schema.users.tenantId, T), isNull(schema.users.deletedAt)));
    if (!r || refId === id) add("referred_by_user_id", "Geçersiz referans seçimi."); else refType = r.kind === "staff" ? "staff" : "company_user";
  }
  const avatar = fd.get("avatar");
  if (avatar instanceof File && avatar.size) {
    if (avatar.size > 2 * 1024 * 1024) add("avatar", "Profil fotoğrafı en fazla 2 MB olabilir.");
    else if (!/^image\/(jpeg|png|webp)$/.test(avatar.type)) add("avatar", "Profil fotoğrafı JPG, PNG veya WebP olmalıdır.");
  }
  if (Object.keys(errors).length) return { success: false, status: 422, message: "Lütfen işaretli alanları düzeltin.", errors };
  // Önizleme (içe aktarma dry_run): doğrulama tamam, hiçbir şey yazılmaz
  if (dryRun) return { success: true };

  const u = schema.users;
  let userId = id;
  // Personel ek bilgileri; hassas alanlar yalnız yetkili ve formda gönderildiyse yazılır
  function staffEk(): Partial<typeof u.$inferInsert> {
    const o: Partial<typeof u.$inferInsert> = {};
    if (occupation !== null) o.title = occupation || null;
    if (fd.has("registration_number") || fd.has("data_json[ministry_registration_number]")) o.ministryRegNo = regNo || null; else if (id) o.ministryRegNo = null;
    if (fd.has("hire_date")) o.hireDate = hireDate || null; else if (id) o.hireDate = null;
    if (actor.canSensitive !== false) { o.nationalId = tc || null; o.diplomaNo = diplomaNo || null; o.diplomaDate = diplomaDate || null; }
    return o;
  }
  if (id) {
    const [before] = await db.select().from(u).where(and(eq(u.id, id), eq(u.tenantId, T), eq(u.kind, kind), isNull(u.deletedAt)));
    if (!before) return { success: false, status: 404, message: staff ? "Personel bulunamadı." : "Yetkili bulunamadı." };
    // Kendi e-postasını değiştiren kullanıcıdan mevcut parola istenir (orijinal mevcutParolaGerekli)
    if (id === actor.id) {
      const eski = (await db.select({ e: schema.userEmails.email }).from(schema.userEmails).where(eq(schema.userEmails.userId, id))).map((x) => x.e);
      if (emails.some((e) => !eski.includes(e.email))) {
        const cur = String(fd.get("current_password") ?? "");
        if (!cur || !before.passwordHash || !(await verifyPassword(cur, before.passwordHash)))
          return { success: false, status: 422, message: "Lütfen işaretli alanları düzeltin.", errors: { current_password: ["Mevcut parolanız doğrulanamadı."] } };
      }
    }
    if (staff && isActive && !before.isActive && actor.userLimit && (await staffAktif(T)) >= actor.userLimit)
      return { success: false, status: 422, message: "Paket personel limitine ulaşıldı.", errors: { is_active: ["Paket personel limitine ulaşıldı."] } };
    const set: Partial<typeof u.$inferInsert> = staff
      ? { name, phone: phone || null, updatedAt: new Date(), isActive, ...(roleId ? { roleId } : {}), ...staffEk() }
      : { name, phone: phone || null, referrerType: refType, referrerUserId: refId, updatedAt: new Date(), isActive, panelAccess: isActive };
    if (companyIds.length) set.companyId = mainCompany;
    if (pwHash) set.passwordHash = pwHash;
    if (fd.get("remove_avatar") === "1") set.avatarPath = null;
    await db.update(u).set(set).where(eq(u.id, id));
    if (!isActive && before.isActive) await db.delete(schema.sessions).where(eq(schema.sessions.userId, id));
    const et = staff ? "user" : "company_user";
    await audit({ tenantId: T, entityType: et, entityId: id, action: "updated", actorUserId: actor.id,
      before: staff ? { name: before.name, phone: before.phone, is_active: before.isActive, role_id: before.roleId } : { name: before.name, phone: before.phone, is_active: before.isActive, company_id: before.companyId },
      after: staff ? { name, phone: phone || null, is_active: isActive, role_id: set.roleId ?? before.roleId } : { name, phone: phone || null, is_active: isActive, company_id: set.companyId ?? before.companyId } });
    if (pwHash) await audit({ tenantId: T, entityType: et, entityId: id, action: "password_changed", actorUserId: actor.id });
  } else if (staff) {
    if (isActive && actor.userLimit && (await staffAktif(T)) >= actor.userLimit)
      return { success: false, status: 422, message: "Paket personel limitine ulaşıldı.", errors: { is_active: ["Paket personel limitine ulaşıldı."] } };
    const [r] = await db.insert(u).values({ tenantId: T, kind: "staff", name, phone: phone || null, roleId, passwordHash: pwHash ?? null, isActive, ...staffEk() }).returning({ id: u.id });
    userId = r.id;
    await audit({ tenantId: T, entityType: "user", entityId: r.id, action: "created", actorUserId: actor.id, after: { name, phone: phone || null, role_id: roleId, is_active: isActive } });
  } else {
    const [role] = await db.select({ id: schema.roles.id }).from(schema.roles).where(and(eq(schema.roles.tenantId, T), eq(schema.roles.slug, "company_manager")));
    const [r] = await db.insert(u).values({
      tenantId: T, kind: "company", name, phone: phone || null, roleId: role?.id ?? null, companyId: mainCompany, passwordHash: pwHash ?? null,
      isActive, panelAccess: isActive, referrerType: refType, referrerUserId: refId,
    }).returning({ id: u.id });
    userId = r.id;
    await audit({ tenantId: T, entityType: "company_user", entityId: r.id, action: "created", actorUserId: actor.id, after: { name, phone: phone || null, company_ids: companyIds, is_active: isActive } });
    for (const cid of companyIds) await audit({ tenantId: T, entityType: "company", entityId: cid, action: "contact_created", actorUserId: actor.id, meta: { userId: r.id } });
  }

  // E-postalar: silinmiş kullanıcılarda kalan aynı adresler serbest bırakılır, sonra liste eşitlenir
  const ue = schema.userEmails;
  const addrs = emails.map((e) => e.email);
  const stale = await db.select({ id: ue.id }).from(ue).innerJoin(u, eq(u.id, ue.userId))
    .where(and(eq(ue.tenantId, T), inArray(ue.email, addrs), ne(ue.userId, userId!), isNotNull(u.deletedAt)));
  if (stale.length) await db.delete(ue).where(inArray(ue.id, stale.map((s) => s.id)));
  await db.delete(ue).where(eq(ue.userId, userId!));
  await db.insert(ue).values(emails.map((e) => ({ tenantId: T, userId: userId!, email: e.email, type: TYPE_IN[e.type] ?? "work", isPrimary: e.is_primary })));

  if (staff && (deptIds.length || fd.get("department_ids_bos") === "1")) {
    await db.delete(schema.userDepartments).where(eq(schema.userDepartments.userId, userId!));
    if (deptIds.length) await db.insert(schema.userDepartments).values([...new Set(deptIds)].map((d) => ({ userId: userId!, departmentId: d })));
  }
  if (!staff && companyIds.length) {
    await db.delete(schema.userCompanies).where(eq(schema.userCompanies.userId, userId!));
    await db.insert(schema.userCompanies).values(companyIds.map((c) => ({ userId: userId!, companyId: c })));
  }
  if (avatar instanceof File && avatar.size) {
    const f = await storeFile({ tenantId: T, file: avatar, ownerType: "user_avatar", ownerId: userId!, category: "images", uploadedBy: actor.id });
    await db.update(u).set({ avatarPath: String(f.id) }).where(eq(u.id, userId!));
  }
  if (staff) return { success: true, message: id ? "Personel başarıyla güncellendi." : "Personel başarıyla oluşturuldu.", data: { id: userId! } };
  return { success: true, message: id ? "Firma yetkilisi başarıyla güncellendi." : "Firma yetkilisi başarıyla oluşturuldu.", data: { id: userId! } };
}

async function staffAktif(T: number) {
  const u = schema.users;
  return (await db.select({ id: u.id }).from(u).where(and(eq(u.tenantId, T), eq(u.kind, "staff"), eq(u.isActive, true), isNull(u.deletedAt)))).length;
}
