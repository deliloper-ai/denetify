"use client";
import { startTransition, useActionState, useState } from "react";
import t from "../tanitim.module.css";
import s from "./iletisim.module.css";

type Durum = { ok?: boolean; hatalar?: Record<string, string>; mesaj?: string; deneme?: number };

async function gonder(_: Durum, fd: FormData): Promise<Durum> {
  try {
    const r = await fetch("/auth/demo-talebi", { method: "POST", body: fd });
    return { ...((await r.json()) as Durum), deneme: (_.deneme ?? 0) + 1 };
  } catch {
    return { mesaj: "Bağlantı kurulamadı. İnternet bağlantınızı kontrol edip yeniden deneyin.", deneme: (_.deneme ?? 0) + 1 };
  }
}

export function DemoFormu() {
  const [durum, eylem, bekliyor] = useActionState(gonder, {});
  const [kodNo, setKodNo] = useState(0);
  const h = durum.hatalar ?? {};
  // kod tek kullanımlık: her gönderimden sonra yeni görsel istenir
  const kodSrc = `/auth/captcha?_=${kodNo}-${durum.deneme ?? 0}`;

  if (durum.ok) {
    return (
      <div className={s.tamam} role="status">
        <h2>Talebiniz alındı</h2>
        <p>En kısa sürede verdiğiniz e-posta adresinden size dönüş yapacağız.</p>
      </div>
    );
  }

  const alan = (ad: string, etiket: string, ozellik: React.InputHTMLAttributes<HTMLInputElement> = {}, zorunlu = false) => (
    <div className={s.alan}>
      <label htmlFor={ad}>{etiket}{zorunlu && <span aria-hidden="true"> *</span>}</label>
      <input id={ad} name={ad} required={zorunlu} aria-invalid={!!h[ad]} aria-describedby={h[ad] ? `${ad}-hata` : undefined} {...ozellik} />
      {h[ad] && <p id={`${ad}-hata`} className={s.hata}>{h[ad]}</p>}
    </div>
  );

  return (
    <form
      className={s.form}
      noValidate
      // action prop'u formu gönderimden sonra sıfırlar; hata durumunda yazılanlar kalsın diye onSubmit
      onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => eylem(fd)); }}
    >
      {durum.mesaj && <p className={s.genelHata} role="alert">{durum.mesaj}</p>}
      <div className={s.ikili}>
        {alan("ad", "Ad soyad", { autoComplete: "name", maxLength: 120 }, true)}
        {alan("kurulus", "Kuruluş adı", { autoComplete: "organization", maxLength: 160 }, true)}
      </div>
      <div className={s.ikili}>
        {alan("eposta", "E-posta", { type: "email", autoComplete: "email", maxLength: 160 }, true)}
        {alan("telefon", "Telefon", { type: "tel", autoComplete: "tel", maxLength: 40 })}
      </div>
      <div className={s.alan}>
        <label htmlFor="personel">Panel kullanacak kişi sayısı</label>
        <select id="personel" name="personel" defaultValue="">
          <option value="">Seçin</option>
          <option value="1-5">1–5</option>
          <option value="6-20">6–20</option>
          <option value="21-50">21–50</option>
          <option value="50+">50’den fazla</option>
        </select>
      </div>
      <div className={s.alan}>
        <label htmlFor="mesaj">Mesajınız</label>
        <textarea id="mesaj" name="mesaj" rows={5} maxLength={3000} placeholder="Yaptığınız muayene türleri, şu an kullandığınız yöntem, beklentileriniz…" aria-invalid={!!h.mesaj} />
        {h.mesaj && <p className={s.hata}>{h.mesaj}</p>}
      </div>
      {/* bot tuzağı: ekranda görünmez, insanlar doldurmaz */}
      <div className={s.tuzak} aria-hidden="true">
        <label htmlFor="web_sitesi">Web siteniz</label>
        <input id="web_sitesi" name="web_sitesi" tabIndex={-1} autoComplete="off" />
      </div>
      <div className={s.alan}>
        <label htmlFor="captcha">Güvenlik kodu<span aria-hidden="true"> *</span></label>
        <div className={s.kod}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={kodSrc} width={168} height={42} alt="Güvenlik kodu görseli" />
          <button type="button" className={t.baglanti} onClick={() => setKodNo((n) => n + 1)}>Yeni kod</button>
        </div>
        <input id="captcha" name="captcha" required autoComplete="off" maxLength={5} className={s.kodGiris} aria-invalid={!!h.captcha} aria-describedby={h.captcha ? "captcha-hata" : undefined} />
        {h.captcha && <p id="captcha-hata" className={s.hata}>{h.captcha}</p>}
      </div>
      <div className={s.onay}>
        <input id="onay" name="onay" type="checkbox" required aria-invalid={!!h.onay} />
        <label htmlFor="onay">Talebimin yanıtlanması için bu formdaki bilgilerimin işlenmesini kabul ediyorum.</label>
      </div>
      {h.onay && <p className={s.hata}>{h.onay}</p>}
      <button type="submit" className={t.dugme} disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Demo iste"}</button>
    </form>
  );
}
