(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var header = document.querySelector('[data-header]');
  if (header) {
    var setStuck = function () {
      header.classList.toggle('is-stuck', window.scrollY > 8);
    };
    setStuck();
    window.addEventListener('scroll', setStuck, { passive: true });
  }

  var toggle = document.querySelector('[data-nav-toggle]');
  var mobileNav = document.querySelector('[data-mobile-nav]');
  if (toggle && mobileNav) {
    toggle.addEventListener('click', function () {
      var open = mobileNav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
    });

    mobileNav.addEventListener('click', function (ev) {
      if (ev.target.closest('a')) {
        mobileNav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && mobileNav.classList.contains('is-open')) {
        mobileNav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  var revealables = document.querySelectorAll('.reveal');
  if (revealables.length) {
    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealables.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry, i) {
          if (!entry.isIntersecting) return;
          var el = entry.target;

          var siblings = Array.prototype.slice.call(
            el.parentElement ? el.parentElement.children : []
          );
          var delay = Math.min(siblings.indexOf(el), 5) * 60;
          setTimeout(function () { el.classList.add('is-in'); }, delay);
          revealObserver.unobserve(el);
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

      revealables.forEach(function (el) { revealObserver.observe(el); });
    }
  }

  var radar = document.querySelector('[data-radar]');
  if (radar) {

    radar.querySelectorAll('[data-radar-item]').forEach(function (btn) {
      var detail = document.getElementById(btn.getAttribute('aria-controls'));
      if (!detail) return;

      btn.addEventListener('click', function () {
        var willOpen = btn.getAttribute('aria-expanded') !== 'true';

        radar.querySelectorAll('[data-radar-item]').forEach(function (other) {
          var otherDetail = document.getElementById(other.getAttribute('aria-controls'));
          other.setAttribute('aria-expanded', 'false');
          other.classList.remove('is-open');
          if (otherDetail) otherDetail.classList.remove('is-open');
        });

        if (willOpen) {
          btn.setAttribute('aria-expanded', 'true');
          btn.classList.add('is-open');
          detail.classList.add('is-open');
        }
      });
    });

    var meter = radar.querySelector('[data-meter]');
    var counter = radar.querySelector('[data-count-to]');
    var target = meter ? parseInt(meter.getAttribute('data-meter'), 10) : 0;

    var runScore = function () {
      if (meter) meter.style.width = target + '%';
      if (!counter) return;

      if (reduceMotion) { counter.textContent = String(target); return; }

      var started = null;
      var duration = 1400;
      var step = function (now) {
        if (started === null) started = now;
        var p = Math.min((now - started) / duration, 1);

        var eased = 1 - Math.pow(1 - p, 3);
        counter.textContent = String(Math.round(eased * target));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    if (!('IntersectionObserver' in window)) {
      runScore();
    } else {
      var scoreObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          runScore();
          scoreObserver.disconnect();
        });
      }, { threshold: 0.35 });
      scoreObserver.observe(radar);
    }
  }

  var calc = document.querySelector('[data-calc]');
  if (calc) {
    var range   = calc.querySelector('[data-calc-range]');
    var countEl = calc.querySelector('[data-calc-count]');
    var hoursEl = calc.querySelector('[data-calc-hours]');
    var daysEl  = calc.querySelector('[data-calc-days]');

    var manualEl = document.querySelector('[data-manual]');
    var autoEl   = document.querySelector('[data-auto]');
    var manualMin = manualEl ? parseInt(manualEl.textContent, 10) : 45;
    var autoMin   = autoEl   ? parseInt(autoEl.textContent, 10)   : 8;
    var savedPer  = Math.max(manualMin - autoMin, 0);

    var nf = new Intl.NumberFormat('tr-TR');

    var update = function () {
      var count = parseInt(range.value, 10) || 0;
      var hoursPerMonth = Math.round((count * savedPer) / 60);
      var workDaysPerYear = Math.round((hoursPerMonth * 12) / 8);

      if (countEl) countEl.textContent = nf.format(count);
      if (hoursEl) hoursEl.textContent = nf.format(hoursPerMonth);
      if (daysEl)  daysEl.textContent  = nf.format(workDaysPerYear);
    };

    if (range) {
      range.addEventListener('input', update);
      update();
    }
  }

  var simflow = document.querySelector('[data-simflow]');
  if (simflow) {
    var tabs   = Array.prototype.slice.call(simflow.querySelectorAll('[data-sim-tab]'));
    var panels = Array.prototype.slice.call(simflow.querySelectorAll('[data-sim-panel]'));
    var steps  = Array.prototype.slice.call(document.querySelectorAll('[data-sim-step]'));
    var aktif  = 0;
    var zamanlayici = null;
    var duraklat = false;
    var SURE = 4500;

    var goster = function (i) {
      aktif = (i + tabs.length) % tabs.length;

      tabs.forEach(function (t, n) {
        var secili = n === aktif;
        t.setAttribute('aria-selected', String(secili));
        t.setAttribute('tabindex', secili ? '0' : '-1');

        if (n < aktif) { t.setAttribute('data-done', '1'); }
        else { t.removeAttribute('data-done'); }
      });

      panels.forEach(function (p, n) {
        if (n === aktif) {
          p.hidden = false;

          p.classList.remove('is-active');
          void p.offsetWidth;
          p.classList.add('is-active');
        } else {
          p.hidden = true;
          p.classList.remove('is-active');
        }
      });

      steps.forEach(function (s, n) {
        if (n === aktif) { s.setAttribute('data-sim-active', ''); }
        else { s.removeAttribute('data-sim-active'); }
      });
    };

    var baslat = function () {
      if (reduceMotion || duraklat || zamanlayici) return;
      zamanlayici = setInterval(function () { goster(aktif + 1); }, SURE);

      simflow.classList.add('is-oto');
      goster(aktif);
    };
    var durdur = function () {
      if (zamanlayici) { clearInterval(zamanlayici); zamanlayici = null; }
      simflow.classList.remove('is-oto');
    };

    tabs.forEach(function (t, n) {
      t.addEventListener('click', function () {
        duraklat = true;
        durdur();
        goster(n);
      });

      t.addEventListener('keydown', function (ev) {
        var yon = ev.key === 'ArrowRight' ? 1 : (ev.key === 'ArrowLeft' ? -1 : 0);
        if (!yon) return;
        ev.preventDefault();
        duraklat = true;
        durdur();
        goster(aktif + yon);
        tabs[aktif].focus();
      });
    });

    simflow.addEventListener('mouseenter', durdur);
    simflow.addEventListener('mouseleave', baslat);
    simflow.addEventListener('focusin', durdur);

    if ('IntersectionObserver' in window) {
      var simObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { baslat(); } else { durdur(); }
        });
      }, { threshold: 0.25 });
      simObserver.observe(simflow);
    } else {
      baslat();
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { durdur(); } else { baslat(); }
    });

    goster(0);
  }

  var filter = document.querySelector('[data-filter]');
  if (filter) {
    var search   = filter.querySelector('[data-filter-search]');
    var catBtns  = filter.querySelectorAll('[data-filter-cat]');
    var list     = document.querySelector('[data-filter-list]');
    var countEl  = document.querySelector('[data-filter-count]');
    var emptyEl  = document.querySelector('[data-filter-empty]');
    var items    = list ? Array.prototype.slice.call(list.children) : [];

    var onSecili = filter.querySelector('[data-filter-cat].is-active');
    var activeCat = onSecili ? (onSecili.getAttribute('data-filter-cat') || '') : '';

    var norm = function (s) {
      return (s || '').toLocaleLowerCase('tr-TR').trim();
    };

    var sayfaBoyut = parseInt(filter.getAttribute('data-filter-sayfa') || '0', 10);
    var sinir      = sayfaBoyut;
    var dahaBtn    = document.querySelector('[data-filter-daha]');

    var apply = function () {
      var q = norm(search ? search.value : '');
      var shown = 0;
      var eslesen = 0;
      var suzgecBos = !q && !activeCat;

      items.forEach(function (item) {
        var okCat  = !activeCat || item.getAttribute('data-cat') === activeCat;
        var okText = !q || (item.getAttribute('data-text') || '').indexOf(q) !== -1;
        var eslesti = okCat && okText;
        if (eslesti) eslesen++;
        var visible = eslesti && (!sayfaBoyut || !suzgecBos || eslesen <= sinir);
        item.hidden = !visible;
        if (visible) shown++;
      });

      if (dahaBtn) {
        var kalan = suzgecBos && sayfaBoyut ? eslesen - shown : 0;
        dahaBtn.hidden = kalan <= 0;
        var kalanEl = dahaBtn.querySelector('[data-filter-kalan]');
        if (kalanEl) kalanEl.textContent = String(kalan);
      }

      if (countEl) {

        var birim = filter.getAttribute('data-filter-birim') || 'şablon';
        if (suzgecBos && sayfaBoyut && shown < items.length) {
          countEl.textContent = items.length + ' ' + birim + ' · ilk ' + shown + ' tanesi gösteriliyor';
        } else {
          countEl.textContent = shown === items.length
            ? items.length + ' ' + birim + ' listeleniyor'
            : shown + ' / ' + items.length + ' ' + birim + ' listeleniyor';
        }
      }
      if (emptyEl) emptyEl.hidden = shown !== 0;
    };

    if (dahaBtn) {
      dahaBtn.addEventListener('click', function () {
        sinir += sayfaBoyut;
        apply();
      });
    }

    if (search) {
      search.addEventListener('input', apply);

      search.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') ev.preventDefault();
      });
    }

    catBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCat = btn.getAttribute('data-filter-cat') || '';
        catBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        apply();
      });
    });

    var etiketler = filter.querySelectorAll('[data-filter-ara]');
    etiketler.forEach(function (et) {
      et.addEventListener('click', function () {
        if (!search) return;
        var deger = et.getAttribute('data-filter-ara') || '';
        var ayni  = norm(search.value) === norm(deger);
        search.value = ayni ? '' : deger;
        etiketler.forEach(function (e) { e.classList.toggle('is-active', !ayni && e === et); });
        apply();
        search.focus();
      });
    });

    apply();
  }

  document.querySelectorAll('[data-faq]').forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;

    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      panel.classList.toggle('is-open', !open);
    });
  });

  var demoForm = document.querySelector('.form[method="post"]');

  if (demoForm && demoForm.querySelector('[name="kvkk"]')) {

    var telAlan = demoForm.querySelector('[name="telefon"]');

    var telGruplar = function (d) {

      return d.charAt(0) === '0' ? [4, 3, 2, 2] : [3, 3, 2, 2];
    };

    var telRakam = function (ham) {
      var d = String(ham).replace(/\D/g, '');

      if (d.indexOf('0090') === 0) { d = d.slice(4); }
      else if (d.indexOf('90') === 0 && d.length >= 12) { d = d.slice(2); }

      var enFazla = d.charAt(0) === '0' ? 11 : 10;
      return d.slice(0, enFazla);
    };

    var telBicimle = function (ham) {
      var d = telRakam(ham);
      var gruplar = telGruplar(d);
      var parca = [];
      var i = 0;
      for (var g = 0; g < gruplar.length && i < d.length; g++) {
        parca.push(d.substr(i, gruplar[g]));
        i += gruplar[g];
      }
      return parca.join(' ');
    };

    var telSablon = function (deger) {
      return telGruplar(deger.replace(/\D/g, ''))
        .map(function (n) { return new Array(n + 1).join('_'); })
        .join(' ');
    };
    var telIpucu = null;

    if (telAlan && telAlan.parentNode) {
      var sarmal = document.createElement('div');
      sarmal.className = 'tel-alan';
      telAlan.parentNode.insertBefore(sarmal, telAlan);
      sarmal.appendChild(telAlan);

      telIpucu = document.createElement('span');
      telIpucu.className = 'tel-ipucu';
      telIpucu.setAttribute('aria-hidden', 'true');
      telIpucu.innerHTML = '<span class="tel-ipucu__yazilan"></span><span class="tel-ipucu__kalan"></span>';
      sarmal.appendChild(telIpucu);
    }

    var telIpucuTazele = function () {
      if (!telIpucu) { return; }
      var yazilan = telAlan.value;
      var sablon  = telSablon(yazilan);

      if (yazilan === '' || yazilan.length >= sablon.length) {
        telIpucu.hidden = true;
        return;
      }
      telIpucu.hidden = false;
      telIpucu.querySelector('.tel-ipucu__yazilan').textContent = yazilan;
      telIpucu.querySelector('.tel-ipucu__kalan').textContent = sablon.slice(yazilan.length);
    };

    if (telAlan) {
      var telUygula = function (imlectenOnceRakam) {
        var yeni = telBicimle(telAlan.value);
        telAlan.value = yeni;
        telIpucuTazele();

        if (imlectenOnceRakam === null) { return; }

        var sayac = 0;
        var konum = yeni.length;
        for (var k = 0; k < yeni.length; k++) {
          if (/\d/.test(yeni.charAt(k))) {
            sayac++;
            if (sayac === imlectenOnceRakam) { konum = k + 1; break; }
          }
        }
        try { telAlan.setSelectionRange(konum, konum); } catch (e) {   }
      };

      telAlan.addEventListener('input', function () {
        var bas = telAlan.selectionStart;
        var oncesi = telAlan.value.slice(0, bas === null ? telAlan.value.length : bas);
        telUygula((oncesi.match(/\d/g) || []).length);
      });

      telAlan.addEventListener('blur', function () { telUygula(null); });

      if (telAlan.value) { telUygula(null); }
      telIpucuTazele();
    }

    var kurallar = {
      kurulus: function (v) {

        if (v.trim() === '') { return ''; }
        return v.trim().length < 2 ? 'Kuruluş adını en az 2 harfle yazın ya da boş bırakın.' : '';
      },
      ad: function (v) {
        return v.trim().length < 3 ? 'Ad ve soyadınızı yazın.' : '';
      },
      eposta: function (v) {
        if (v.trim() === '') { return ''; }

        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
          ? '' : 'Geçerli bir e-posta adresi yazın.';
      },
      telefon: function (v) {
        return (v.match(/\d/g) || []).length < 10
          ? 'Telefon numarasını eksiksiz yazın.' : '';
      },
      tip: function (v) {
        return '';
      },
      ekip: function (v) {
        return '';
      },
      mesaj: function (v) {
        return v.length > 2000 ? 'Mesaj 2000 karakteri aşamaz.' : '';
      },
      kvkk: function (v, alan) {
        return alan.checked ? '' : 'Devam etmek için aydınlatma metnini onaylayın.';
      }
    };

    var zorunluAlanlar = ['ad', 'telefon', 'kurulus', 'kvkk'];

    var alanKutusu = function (alan) {
      return alan.closest ? alan.closest('.field') : null;
    };

    var hatayiGoster = function (alan, mesaj) {
      var kutu = alanKutusu(alan);
      if (!kutu) { return; }

      var id = 'e-' + alan.name;
      var mevcut = kutu.querySelector('.field__error');

      if (mesaj === '') {
        kutu.classList.remove('is-error');
        alan.removeAttribute('aria-invalid');
        alan.removeAttribute('aria-describedby');
        if (mevcut) { mevcut.remove(); }
        return;
      }

      kutu.classList.add('is-error');
      alan.setAttribute('aria-invalid', 'true');
      alan.setAttribute('aria-describedby', id);

      if (!mevcut) {
        mevcut = document.createElement('p');
        mevcut.className = 'field__error';
        mevcut.id = id;

        kutu.appendChild(mevcut);
      }
      mevcut.textContent = mesaj;
    };

    var alanDenetle = function (ad) {
      var alan = demoForm.querySelector('[name="' + ad + '"]');
      if (!alan) { return true; }
      var mesaj = kurallar[ad](alan.value, alan);
      hatayiGoster(alan, mesaj);
      return mesaj === '';
    };

    var ozetGoster = function (goster) {
      var ozet = demoForm.parentNode.querySelector('[data-js-ozet]');

      if (!goster) {
        if (ozet) { ozet.remove(); }
        return;
      }
      if (ozet) { return; }

      ozet = document.createElement('div');
      ozet.className = 'notice notice--error';
      ozet.setAttribute('role', 'alert');
      ozet.setAttribute('data-js-ozet', '');
      ozet.innerHTML =
        '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
        '<circle cx="10" cy="10" r="8.6" stroke="currentColor" stroke-width="1.4"/>' +
        '<path d="M10 5.6v5M10 13.6v.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
        '</svg><div><strong>Formda eksik alanlar var.</strong>' +
        '<p>İşaretli alanları tamamlayın, gerisini biz hallederiz.</p></div>';
      demoForm.parentNode.insertBefore(ozet, demoForm);
    };

    zorunluAlanlar.forEach(function (ad) {
      var alan = demoForm.querySelector('[name="' + ad + '"]');
      if (!alan) { return; }

      var olay = (alan.type === 'checkbox' || alan.tagName === 'SELECT') ? 'change' : 'blur';
      alan.addEventListener(olay, function () { alanDenetle(ad); });

      alan.addEventListener('input', function () {
        var kutu = alanKutusu(alan);

        if (ad === 'mesaj') { alanDenetle(ad); return; }

        if (kutu && kutu.classList.contains('is-error')) { alanDenetle(ad); }
      });
    });

    demoForm.addEventListener('submit', function (ev) {
      var ilkHatali = null;

      zorunluAlanlar.forEach(function (ad) {
        if (!alanDenetle(ad) && ilkHatali === null) {
          ilkHatali = demoForm.querySelector('[name="' + ad + '"]');
        }
      });

      if (ilkHatali === null) {
        ozetGoster(false);
        return;
      }

      ev.preventDefault();
      ozetGoster(true);

      var ekKutu = ilkHatali.closest('details');
      if (ekKutu && !ekKutu.open) { ekKutu.open = true; }

      var hedef = alanKutusu(ilkHatali) || ilkHatali;
      hedef.scrollIntoView({ behavior: 'smooth', block: 'center' });
      ilkHatali.focus({ preventScroll: true });
    });
  }

  var buyutec = document.querySelector('[data-buyutec]');
  var acicilar = document.querySelectorAll('[data-rapor-ac]');

  if (buyutec && acicilar.length) {
    var bSahne    = buyutec.querySelector('[data-buyutec-sahne]');
    var bGorsel   = buyutec.querySelector('[data-buyutec-gorsel]');
    var bAd       = buyutec.querySelector('[data-buyutec-ad]');
    var bSayac    = buyutec.querySelector('[data-buyutec-sayac]');
    var bGeri     = buyutec.querySelector('[data-buyutec-geri]');
    var bIleri    = buyutec.querySelector('[data-buyutec-ileri]');
    var bKapat    = buyutec.querySelector('[data-buyutec-kapat]');
    var bSeritler = buyutec.querySelector('[data-buyutec-seritler]');

    var bUzak     = buyutec.querySelector('[data-buyutec-uzak]');
    var bYakin    = buyutec.querySelector('[data-buyutec-yakin]');
    var bOran     = buyutec.querySelector('[data-buyutec-oran]');

    var sayfalar = [];
    var indeks = 0;
    var acanDugme = null;

    var OLCEK_EN_COK = 4;
    var ADIMLAR = [1, 1.5, 2, 3, 4];
    var olcek = 1;
    var tabanEn = 0;
    var suruk = null;
    var surukledi = false;

    function oranYaz() {
      bOran.textContent = Math.round(olcek * 100) + '%';
      bUzak.disabled = olcek <= 1;
      bYakin.disabled = olcek >= OLCEK_EN_COK;
    }

    function yakinKapat() {
      olcek = 1;
      buyutec.classList.remove('is-yakin', 'is-suruklen');
      bGorsel.style.width = '';
      bSahne.scrollLeft = 0;
      bSahne.scrollTop = 0;
      oranYaz();
    }

    function olcekUygula(yeni, x, y) {
      yeni = Math.max(1, Math.min(OLCEK_EN_COK, yeni));
      if (Math.abs(yeni - 1) < 0.01) { yakinKapat(); return; }

      if (olcek === 1) { tabanEn = bGorsel.getBoundingClientRect().width || tabanEn; }
      if (!tabanEn) { return; }

      var r = bGorsel.getBoundingClientRect();
      var s = bSahne.getBoundingClientRect();
      if (x == null) { x = s.left + s.width / 2; y = s.top + s.height / 2; }
      var fx = Math.max(0, Math.min(1, (x - r.left) / r.width));
      var fy = Math.max(0, Math.min(1, (y - r.top) / r.height));

      olcek = yeni;
      buyutec.classList.add('is-yakin');
      bGorsel.style.width = Math.round(tabanEn * olcek) + 'px';

      var r2 = bGorsel.getBoundingClientRect();
      bSahne.scrollLeft += (r2.left + fx * r2.width) - x;
      bSahne.scrollTop  += (r2.top + fy * r2.height) - y;
      oranYaz();
    }

    function adim(yon) {
      var hedef = olcek;
      if (yon > 0) {
        for (var a = 0; a < ADIMLAR.length; a++) { if (ADIMLAR[a] > olcek + 0.01) { hedef = ADIMLAR[a]; break; } }
      } else {
        for (var b = ADIMLAR.length - 1; b >= 0; b--) { if (ADIMLAR[b] < olcek - 0.01) { hedef = ADIMLAR[b]; break; } }
      }
      olcekUygula(hedef);
    }

    function sayfaGoster(i) {
      if (!sayfalar.length) { return; }
      indeks = (i + sayfalar.length) % sayfalar.length;
      var s = sayfalar[indeks];

      yakinKapat();
      bGorsel.src = s.yol;
      bGorsel.width = s.en;
      bGorsel.height = s.boy;
      bGorsel.alt = bAd.textContent + ' — sayfa ' + (indeks + 1);
      bSayac.textContent = (indeks + 1) + ' / ' + sayfalar.length;

      var cok = sayfalar.length > 1;
      bGeri.hidden = !cok;
      bIleri.hidden = !cok;
      bSeritler.hidden = !cok;

      var kucukler = bSeritler.querySelectorAll('button');
      for (var k = 0; k < kucukler.length; k++) {
        kucukler[k].classList.toggle('is-aktif', k === indeks);
        kucukler[k].setAttribute('aria-current', k === indeks ? 'true' : 'false');
      }
    }

    function seritleriKur() {
      bSeritler.innerHTML = '';
      if (sayfalar.length < 2) { return; }
      sayfalar.forEach(function (s, i) {
        var d = document.createElement('button');
        d.type = 'button';
        d.className = 'buyutec__serit';
        d.setAttribute('aria-label', 'Sayfa ' + (i + 1));
        var im = document.createElement('img');
        im.src = s.yol;
        im.alt = bAd.textContent + ' — sayfa ' + (i + 1) + ' küçük önizlemesi';
        im.loading = 'lazy';
        d.appendChild(im);
        d.addEventListener('click', function () { sayfaGoster(i); });
        bSeritler.appendChild(d);
      });
    }

    function ac(dugme) {
      var ham = dugme.getAttribute('data-rapor-sayfalar');
      try { sayfalar = JSON.parse(ham) || []; } catch (e) { sayfalar = []; }
      if (!sayfalar.length) { return; }

      acanDugme = dugme;
      bAd.textContent = dugme.getAttribute('data-rapor-ad') || '';
      seritleriKur();
      sayfaGoster(0);

      buyutec.hidden = false;
      buyutec.setAttribute('aria-hidden', 'false');

      document.documentElement.style.overflow = 'hidden';

      requestAnimationFrame(function () { buyutec.classList.add('is-acik'); });
      bKapat.focus();
    }

    function kapat() {
      buyutec.classList.remove('is-acik');
      yakinKapat();
      document.documentElement.style.overflow = '';
      buyutec.setAttribute('aria-hidden', 'true');

      var bitir = function () {
        buyutec.hidden = true;
        bGorsel.removeAttribute('src');
      };
      if (reduceMotion) { bitir(); } else { setTimeout(bitir, 180); }

      if (acanDugme) { acanDugme.focus(); acanDugme = null; }
    }

    document.addEventListener('click', function (ev) {
      var acici = ev.target.closest('[data-rapor-ac]');
      if (!acici) { return; }
      ev.preventDefault();
      ev.stopPropagation();
      ac(acici);
    });

    bKapat.addEventListener('click', kapat);
    bGeri.addEventListener('click', function () { sayfaGoster(indeks - 1); });
    bIleri.addEventListener('click', function () { sayfaGoster(indeks + 1); });

    bUzak.addEventListener('click', function () { adim(-1); });
    bYakin.addEventListener('click', function () { adim(1); });
    bOran.addEventListener('click', yakinKapat);

    buyutec.addEventListener('click', function (ev) {
      if (surukledi || olcek > 1) { return; }
      if (ev.target === buyutec || ev.target === bSahne) { kapat(); }
    });

    bGorsel.draggable = false;
    bGorsel.addEventListener('click', function (ev) {
      if (surukledi) { return; }
      if (olcek > 1) { yakinKapat(); return; }
      var en = bGorsel.getBoundingClientRect().width || 1;

      var genislik = (bSahne.clientWidth - 20) / en;
      olcekUygula(Math.max(2, genislik), ev.clientX, ev.clientY);
    });

    bSahne.addEventListener('pointerdown', function (ev) {
      if (olcek === 1 || ev.button !== 0 || ev.pointerType === 'touch') { return; }
      suruk = { x: ev.clientX, y: ev.clientY, sl: bSahne.scrollLeft, st: bSahne.scrollTop };
      surukledi = false;
      ev.preventDefault();
    });
    window.addEventListener('pointermove', function (ev) {
      if (!suruk) { return; }
      var dx = ev.clientX - suruk.x;
      var dy = ev.clientY - suruk.y;
      if (!surukledi && Math.abs(dx) + Math.abs(dy) > 4) {
        surukledi = true;
        buyutec.classList.add('is-suruklen');
      }
      if (surukledi) {
        bSahne.scrollLeft = suruk.sl - dx;
        bSahne.scrollTop = suruk.st - dy;
      }
    });
    window.addEventListener('pointerup', function () {
      if (!suruk) { return; }
      suruk = null;
      buyutec.classList.remove('is-suruklen');

      setTimeout(function () { surukledi = false; }, 0);
    });

    bSahne.addEventListener('wheel', function (ev) {
      if (!(ev.ctrlKey || ev.metaKey)) { return; }
      ev.preventDefault();
      olcekUygula(olcek * (ev.deltaY < 0 ? 1.2 : 1 / 1.2), ev.clientX, ev.clientY);
    }, { passive: false });

    window.addEventListener('resize', function () {
      if (!buyutec.hidden && olcek > 1) { yakinKapat(); }
    });

    document.addEventListener('keydown', function (ev) {
      if (buyutec.hidden) { return; }
      if (ev.key === 'Escape') { kapat(); return; }
      if (ev.key === '+' || ev.key === '=') { ev.preventDefault(); adim(1); return; }
      if (ev.key === '-' || ev.key === '_') { ev.preventDefault(); adim(-1); return; }
      if (ev.key === '0') { ev.preventDefault(); yakinKapat(); return; }

      if (olcek > 1) { return; }
      if (ev.key === 'ArrowLeft')  { sayfaGoster(indeks - 1); }
      if (ev.key === 'ArrowRight') { sayfaGoster(indeks + 1); }
    });

    buyutec.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab') { return; }
      var odaklanabilir = buyutec.querySelectorAll('button:not([hidden])');
      if (!odaklanabilir.length) { return; }
      var ilk = odaklanabilir[0];
      var son = odaklanabilir[odaklanabilir.length - 1];
      if (ev.shiftKey && document.activeElement === ilk) {
        ev.preventDefault(); son.focus();
      } else if (!ev.shiftKey && document.activeElement === son) {
        ev.preventDefault(); ilk.focus();
      }
    });

    var dokunX = null;
    bSahne.addEventListener('touchstart', function (ev) {
      dokunX = (olcek === 1 && ev.touches.length === 1) ? ev.touches[0].clientX : null;
    }, { passive: true });
    bSahne.addEventListener('touchend', function (ev) {
      if (dokunX === null) { return; }
      var fark = ev.changedTouches[0].clientX - dokunX;
      if (Math.abs(fark) > 50) { sayfaGoster(indeks + (fark < 0 ? 1 : -1)); }
      dokunX = null;
    }, { passive: true });
  }

})();

(function () {
  'use strict';

  var katman = document.querySelector('[data-kampanya]');
  if (!katman) { return; }

  var ANAHTAR = 'dz-kampanya-kapatildi';
  var GUN     = 30 * 24 * 60 * 60 * 1000;

  function gorulduMu() {
    try {
      var t = window.localStorage.getItem(ANAHTAR);
      return t !== null && (Date.now() - Number(t)) < GUN;
    } catch (e) { return false; }
  }

  function isaretle() {
    try { window.localStorage.setItem(ANAHTAR, String(Date.now())); } catch (e) {}
  }

  if (gorulduMu()) { return; }

  var kutu     = katman.querySelector('.kampanya-katman__kutu');
  var acildi   = false;
  var oncekiOdak = null;

  function ac() {
    if (acildi) { return; }
    acildi = true;

    var oneri = document.querySelector('[data-oneri]');
    if (oneri && !oneri.hidden) {
      oneri.classList.remove('is-acik');
      oneri.hidden = true;
      var oneriPerde = document.querySelector('[data-oneri-perde]');
      if (oneriPerde) { oneriPerde.classList.remove('is-acik'); oneriPerde.hidden = true; }
    }

    try { window.sessionStorage.setItem('dz-kampanya-acildi', '1'); } catch (e) {}

    oncekiOdak = document.activeElement;
    katman.hidden = false;
    katman.setAttribute('aria-hidden', 'false');

    requestAnimationFrame(function () { katman.classList.add('is-acik'); });

    document.body.style.overflow = 'hidden';
    if (kutu) { kutu.focus(); }

    temizle();
  }

  function kapat() {
    katman.classList.remove('is-acik');
    katman.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    isaretle();

    window.setTimeout(function () { katman.hidden = true; }, 200);

    if (oncekiOdak && oncekiOdak.focus) { oncekiOdak.focus(); }
  }

  function cikisNiyeti(ev) {

    if (ev.clientY <= 0) { ac(); }
  }

  function temizle() {
    document.removeEventListener('mouseout', cikisNiyeti);
  }

  var MASAUSTU_KAMP = window.matchMedia('(min-width: 900px)');
  if (!MASAUSTU_KAMP.matches) { return; }

  window.setTimeout(function () {
    document.addEventListener('mouseout', cikisNiyeti);
  }, 8000);

  katman.querySelectorAll('[data-kampanya-kapat]').forEach(function (d) {
    d.addEventListener('click', kapat);
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && acildi && !katman.hidden) { kapat(); }
  });
})();

(function () {
  'use strict';

  var kart = document.querySelector('[data-oneri]');
  if (!kart) { return; }

  var perde = document.querySelector('[data-oneri-perde]');
  var MASAUSTU = window.matchMedia('(min-width: 900px)');
  var modal = false;
  var oncekiOdak = null;

  var SUSTUR  = 'dz-oneri-kapatildi';
  var OTURUM  = 'dz-oneri-goruldu';
  var GUN     = 7 * 24 * 60 * 60 * 1000;
  var SURE_MS = 10000;
  var ADIM_MS = 500;

  function oku(depo, anahtar) {
    try { return window[depo].getItem(anahtar); } catch (e) { return null; }
  }
  function yaz(depo, anahtar, deger) {
    try { window[depo].setItem(anahtar, deger); } catch (e) {}
  }

  var DENEME = /[?&]oneri=test\b/.test(window.location.search);
  if (DENEME) { SURE_MS = 2000; }

  var susturuldu = oku('localStorage', SUSTUR);
  if (!DENEME && susturuldu !== null && (Date.now() - Number(susturuldu)) < GUN) { return; }
  if (!DENEME && oku('sessionStorage', OTURUM) !== null) { return; }

  if (!DENEME && oku('sessionStorage', 'dz-kampanya-acildi') !== null) { return; }

  var ref = document.referrer || '';
  if (/^https?:\/\/([a-z0-9-]+\.)*(google|bing|yandex|duckduckgo|yahoo)\./i.test(ref)) {
    var arama = kart.querySelector('[data-oneri-arama]');
    var genel = kart.querySelector('[data-oneri-genel]');
    if (arama && genel) { arama.hidden = false; genel.hidden = true; }
  }

  var gecen    = 0;
  var kaydirdi = false;
  var acildi   = false;
  var sayac    = null;

  function kisaSayfa() {
    return (document.documentElement.scrollHeight - window.innerHeight) < 300;
  }

  function kaydirma() {
    if (window.scrollY > 120) {
      kaydirdi = true;
      window.removeEventListener('scroll', kaydirma);
    }
  }

  function kampanyaAcik() {
    var k = document.querySelector('[data-kampanya]');
    return !!(k && !k.hidden);
  }

  function ac() {
    if (acildi) { return; }
    acildi = true;
    window.clearInterval(sayac);
    if (!DENEME) { yaz('sessionStorage', OTURUM, '1'); }

    modal = MASAUSTU.matches && !!perde;
    kart.hidden = false;
    if (modal) {
      perde.hidden = false;
      kart.setAttribute('role', 'dialog');
      kart.setAttribute('aria-modal', 'true');
      document.body.style.overflow = 'hidden';
    }

    void kart.offsetWidth;
    kart.classList.add('is-acik');
    if (modal) { perde.classList.add('is-acik'); }

    if (modal) {
      oncekiOdak = document.activeElement;
      kart.focus({ preventScroll: true });
    }

    document.dispatchEvent(new CustomEvent('dz:oneri', { detail: { acik: true } }));
  }

  function kapat() {
    if (kart.hidden) { return; }
    document.dispatchEvent(new CustomEvent('dz:oneri', { detail: { acik: false } }));
    kart.classList.remove('is-acik');
    if (perde) { perde.classList.remove('is-acik'); }
    if (!DENEME) { yaz('localStorage', SUSTUR, String(Date.now())); }
    window.setTimeout(function () {
      kart.hidden = true;
      if (perde) { perde.hidden = true; }
    }, 250);

    if (modal) {
      document.body.style.overflow = '';
      kart.removeAttribute('role');
      kart.removeAttribute('aria-modal');
      if (oncekiOdak && oncekiOdak.focus) { oncekiOdak.focus({ preventScroll: true }); }
    }
  }

  sayac = window.setInterval(function () {
    if (document.visibilityState !== 'visible') { return; }
    gecen += ADIM_MS;
    if (gecen < SURE_MS) { return; }
    if (!(DENEME || kaydirdi || kisaSayfa())) { return; }
    if (kampanyaAcik()) { return; }

    var cerez = document.querySelector('[data-cerez-bilgi]');
    if (cerez && !cerez.hidden) { return; }
    ac();
  }, ADIM_MS);

  window.addEventListener('scroll', kaydirma, { passive: true });

  if (perde) { perde.addEventListener('click', kapat); }

  kart.querySelectorAll('[data-oneri-kapat]').forEach(function (d) {
    d.addEventListener('click', kapat);
  });

  kart.querySelectorAll('[data-oneri-git]').forEach(function (git) {
    git.addEventListener('click', function () {
      yaz('localStorage', SUSTUR, String(Date.now()));
    });
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape' || kart.hidden) { return; }
    if (modal || kart.contains(document.activeElement)) { kapat(); }
  });
})();

(function () {
  'use strict';

  var cubuk = document.querySelector('[data-alt-cubuk]');
  if (!cubuk) { return; }

  var MOBIL = window.matchMedia('(max-width: 900px)');
  var ESIK  = 500;
  var ANAHTAR = 'dz-alt-cubuk-kapali';
  var oneriAcik = false;
  var cerezAcik = false;
  var yaziyor   = false;
  var gorunur   = false;
  var susturuldu = false;

  try { susturuldu = window.sessionStorage.getItem(ANAHTAR) !== null; } catch (e) {}

  function guncelle() {
    var goster = MOBIL.matches && window.scrollY > ESIK && !oneriAcik && !cerezAcik && !yaziyor && !susturuldu;
    if (goster === gorunur) { return; }
    gorunur = goster;

    if (goster) {
      cubuk.hidden = false;
      void cubuk.offsetWidth;
      cubuk.classList.add('is-acik');
      document.body.classList.add('has-alt-cubuk');
    } else {
      cubuk.classList.remove('is-acik');
      document.body.classList.remove('has-alt-cubuk');
      window.setTimeout(function () { if (!gorunur) { cubuk.hidden = true; } }, 260);
    }
  }

  window.addEventListener('scroll', guncelle, { passive: true });
  window.addEventListener('resize', guncelle);

  var kapatDugme = cubuk.querySelector('[data-alt-cubuk-kapat]');
  if (kapatDugme) {
    kapatDugme.addEventListener('click', function () {
      susturuldu = true;
      try { window.sessionStorage.setItem(ANAHTAR, '1'); } catch (e) {}
      guncelle();
    });
  }

  document.addEventListener('dz:oneri', function (ev) {
    oneriAcik = !!(ev.detail && ev.detail.acik);
    guncelle();
  });

  document.addEventListener('dz:cerez', function (ev) {
    cerezAcik = !!(ev.detail && ev.detail.acik);
    guncelle();
  });

  document.addEventListener('focusin', function (ev) {
    var t = ev.target;
    yaziyor = !!(t && t.matches && t.matches('input, textarea, select') && !cubuk.contains(t));
    guncelle();
  });
  document.addEventListener('focusout', function () {
    window.setTimeout(function () {
      var a = document.activeElement;
      yaziyor = !!(a && a.matches && a.matches('input, textarea, select'));
      guncelle();
    }, 0);
  });

  guncelle();
})();

(function () {
  'use strict';

  document.querySelectorAll('[data-vitrin]').forEach(function (kok) {
    var serit    = kok.querySelector('[data-vitrin-sekmeler]');
    var sekmeler = Array.prototype.slice.call(kok.querySelectorAll('[role="tab"]'));
    if (!serit || !sekmeler.length) return;

    var paneller = sekmeler.map(function (s) { return document.getElementById(s.getAttribute('aria-controls')); });

    function sec(n, odakla) {
      sekmeler.forEach(function (s, i) {
        var secili = i === n;
        s.setAttribute('aria-selected', secili ? 'true' : 'false');
        s.tabIndex = secili ? 0 : -1;
        if (paneller[i]) paneller[i].hidden = !secili;
      });
      if (odakla) sekmeler[n].focus();
      var s = sekmeler[n];
      if (serit.scrollWidth > serit.clientWidth) {
        serit.scrollTo({ left: s.offsetLeft - 16, behavior: 'smooth' });
      }
    }

    serit.hidden = false;
    kok.classList.add('vitrin--js');
    sec(0, false);

    sekmeler.forEach(function (s, i) {
      s.addEventListener('click', function () { sec(i, false); });
      s.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = (i + 1) % sekmeler.length;
        if (e.key === 'ArrowLeft')  n = (i - 1 + sekmeler.length) % sekmeler.length;
        if (e.key === 'Home') n = 0;
        if (e.key === 'End')  n = sekmeler.length - 1;
        if (n !== null) { e.preventDefault(); sec(n, true); }
      });
    });
  });
})();

(function () {
  'use strict';

  var sahne = document.querySelector('[data-hero-rapor]');
  if (!sahne) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var adimlar  = Array.prototype.slice.call(sahne.querySelectorAll('[data-hr-adim]'));
  var alanlar  = adimlar.filter(function (a) { return a.classList.contains('hr-alan'); });
  var olcum    = sahne.querySelector('.hr-olcum');
  var imza     = sahne.querySelector('.hr-imza');
  var yazi     = sahne.querySelector('[data-hr-yaz]');
  var hedef    = yazi ? yazi.textContent : '';
  var mesajlar = Array.prototype.slice.call(sahne.querySelectorAll('[data-hero-mesaj] > span'));

  var bekleyen = [], mesajZaman = null, calisiyor = false, gorunur = true, k = 0;

  function sonra(ms, fn) { bekleyen.push(window.setTimeout(fn, ms)); }
  function temizle() { bekleyen.forEach(window.clearTimeout); bekleyen = []; }

  function simdi(el) {
    adimlar.forEach(function (a) { a.classList.remove('is-simdi'); });
    if (el) el.classList.add('is-simdi');
  }

  function bosalt() {
    adimlar.forEach(function (a) { a.classList.remove('is-dolu', 'is-simdi'); });
    if (yazi) { yazi.textContent = ''; yazi.classList.remove('hr-yaz-imlec'); }
  }

  function dongu() {
    bosalt();
    var t = 700;
    alanlar.forEach(function (a) {
      sonra(t, function () { simdi(a); a.classList.add('is-dolu'); });
      t += 520;
    });

    sonra(t, function () { simdi(olcum); if (yazi) yazi.classList.add('hr-yaz-imlec'); });
    t += 350;
    hedef.split('').forEach(function (h, i) {
      sonra(t + i * 220, function () { if (yazi) yazi.textContent = hedef.slice(0, i + 1); });
    });
    t += hedef.length * 220 + 250;
    sonra(t, function () { if (yazi) yazi.classList.remove('hr-yaz-imlec'); if (olcum) olcum.classList.add('is-dolu'); });
    t += 700;
    sonra(t, function () { simdi(null); if (imza) imza.classList.add('is-dolu'); });
    t += 3400;
    sonra(t, dongu);
  }

  function mesajDondur() {
    if (mesajlar.length < 2) return;
    mesajlar[k].classList.remove('is-aktif');
    k = (k + 1) % mesajlar.length;
    mesajlar[k].classList.add('is-aktif');
  }

  function baslat() {
    if (calisiyor || !gorunur || document.hidden) return;
    calisiyor = true;
    sahne.classList.remove('is-durgun');
    sahne.classList.add('hr--canli');
    dongu();
    mesajZaman = window.setInterval(mesajDondur, 4400);
  }
  function durdur() {
    if (!calisiyor) return;
    calisiyor = false;
    temizle();
    window.clearInterval(mesajZaman);
    sahne.classList.add('is-durgun');

    sahne.classList.remove('hr--canli');
    adimlar.forEach(function (a) { a.classList.add('is-dolu'); a.classList.remove('is-simdi'); });
    if (yazi) { yazi.textContent = hedef; yazi.classList.remove('hr-yaz-imlec'); }
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (g) {
      gorunur = g[0].isIntersecting;
      gorunur ? baslat() : durdur();
    }, { threshold: 0.2 }).observe(sahne);
  } else {
    baslat();
  }
  document.addEventListener('visibilitychange', function () {
    document.hidden ? durdur() : baslat();
  });
})();

(function () {
  'use strict';

  var cihaz = document.querySelector('[data-saha]');
  if (!cihaz) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var agMetin = cihaz.querySelector('[data-saha-ag-metin]');
  var madde   = cihaz.querySelector('[data-saha-madde]');
  var cubuk   = cihaz.querySelector('[data-saha-cubuk]');
  var nokta   = cihaz.querySelector('[data-saha-nokta]');
  var durum   = cihaz.querySelector('[data-saha-durum]');
  var alt     = cihaz.querySelector('[data-saha-alt]');
  if (!agMetin || !madde || !cubuk || !durum || !alt) return;

  var ilk = { ag: agMetin.textContent, madde: madde.textContent, durum: durum.innerHTML, alt: alt.textContent };
  var TOPLAM = 18, BAS = 7;
  var bekleyen = [], calisiyor = false;

  function sonra(ms, fn) { bekleyen.push(window.setTimeout(fn, ms)); }

  function sifirla() {
    cihaz.classList.remove('is-bagli', 'is-esitleniyor', 'is-esitlendi');
    agMetin.textContent = ilk.ag;
    madde.textContent = ilk.madde;
    durum.innerHTML = ilk.durum;
    alt.textContent = ilk.alt;
    cubuk.style.setProperty('--o', (BAS / TOPLAM).toFixed(2));
    cubuk.classList.remove('is-tamam');
    if (nokta) nokta.classList.remove('is-tamam');
  }

  function dongu() {
    sifirla();
    var t = 900;
    for (var n = BAS + 1; n <= TOPLAM; n++) {
      (function (n) {
        sonra(t, function () {
          madde.textContent = '#2419 · ' + n + '/' + TOPLAM + ' madde';
          cubuk.style.setProperty('--o', (n / TOPLAM).toFixed(2));
          if (n === TOPLAM) { cubuk.classList.add('is-tamam'); if (nokta) nokta.classList.add('is-tamam'); }
        });
      })(n);
      t += 260;
    }
    t += 700;
    sonra(t, function () {
      cihaz.classList.add('is-bagli');
      agMetin.textContent = 'Bağlantı geldi';
      durum.innerHTML = '<strong class="mono">15 kayıt</strong> eşitleniyor';
      alt.textContent = 'Ölçümler, fotoğraflar ve imza bilgisi gönderiliyor';
    });
    t += 900;
    sonra(t, function () { cihaz.classList.add('is-esitleniyor'); });
    t += 1900;
    sonra(t, function () {
      cihaz.classList.remove('is-bagli', 'is-esitleniyor');
      cihaz.classList.add('is-esitlendi');
      agMetin.textContent = 'Çevrimiçi';
      durum.innerHTML = '<strong class="mono">15 kayıt</strong> eşitlendi ✓';
      alt.textContent = 'Raporlar gerçek numaralarını aldı';
    });
    t += 3200;
    sonra(t, dongu);
  }

  function baslat() {
    if (calisiyor || document.hidden) return;
    calisiyor = true;
    cihaz.classList.remove('is-durgun');
    dongu();
  }
  function durdur() {
    if (!calisiyor) return;
    calisiyor = false;
    bekleyen.forEach(window.clearTimeout); bekleyen = [];
    cihaz.classList.add('is-durgun');
    sifirla();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (g) { g[0].isIntersecting ? baslat() : durdur(); }, { threshold: 0.35 }).observe(cihaz);
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? durdur() : baslat(); });
})();

(function () {
  'use strict';

  var gruplar = Array.prototype.slice.call(document.querySelectorAll('[data-menu-grup]'));
  if (!gruplar.length) return;

  function kapat(except) {
    gruplar.forEach(function (g) { if (g !== except) g.removeAttribute('open'); });
  }

  gruplar.forEach(function (g) {
    g.addEventListener('toggle', function () { if (g.open) kapat(g); });
    g.addEventListener('focusout', function (ev) {
      if (ev.relatedTarget && !g.contains(ev.relatedTarget)) g.removeAttribute('open');
    });
  });

  document.addEventListener('click', function (ev) {
    if (!ev.target.closest('[data-menu-grup]')) kapat(null);
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    gruplar.forEach(function (g) {
      if (!g.open) return;
      g.removeAttribute('open');
      var s = g.querySelector('summary');
      if (s && g.contains(document.activeElement)) s.focus();
    });
  });
})();

(function () {
  'use strict';

  var sayilar = Array.prototype.slice.call(document.querySelectorAll('.kanitbar__sayi'));
  if (!sayilar.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  function say(el) {
    var m = el.textContent.trim().match(/^(\d+)(.*)$/);
    if (!m) return;
    var hedef = parseInt(m[1], 10), ek = m[2], bas = null, SURE = 1100;
    function kare(zaman) {
      if (bas === null) bas = zaman;
      var p = Math.min((zaman - bas) / SURE, 1);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(hedef * e) + ek;
      if (p < 1) window.requestAnimationFrame(kare);
    }
    window.requestAnimationFrame(kare);
  }

  var gozcu = new IntersectionObserver(function (g) {
    g.forEach(function (x) {
      if (!x.isIntersecting) return;
      say(x.target);
      gozcu.unobserve(x.target);
    });
  }, { threshold: 0.6 });
  sayilar.forEach(function (el) { gozcu.observe(el); });
})();

(function () {
  'use strict';

  var bolumler = Array.prototype.slice.call(document.querySelectorAll('.ana-bolum'));
  if (!bolumler.length) return;

  var hepsi = function () { bolumler.forEach(function (b) { b.classList.add('ana-oynat'); }); };

  if (!('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hepsi();
    return;
  }

  var gozcu = new IntersectionObserver(function (g) {
    g.forEach(function (x) {
      if (!x.isIntersecting) return;
      x.target.classList.add('ana-oynat');
      gozcu.unobserve(x.target);
    });
  }, { threshold: 0.25 });
  bolumler.forEach(function (b) { gozcu.observe(b); });
})();

(function () {
  'use strict';

  var kutu = document.querySelector('[data-sinir-deneme]');
  if (!kutu) return;

  var giris = kutu.querySelector('[data-sinir-giris]');
  var deger = kutu.querySelector('[data-sinir-deger]');
  var dolgu = kutu.querySelector('[data-sinir-dolgu]');
  var durum = kutu.querySelector('[data-sinir-durum]');
  var cubuk = dolgu ? dolgu.parentNode : null;
  var sinir = parseFloat(kutu.getAttribute('data-sinir')) || 5;
  var en    = parseFloat(giris.max) || 10;

  function yaz() {
    var v = parseFloat(giris.value);
    var metin = v.toFixed(1).replace('.', ',') + ' Ω';
    var asim = v > sinir;
    deger.textContent = metin;
    dolgu.style.width = Math.min(100, (v / en) * 100) + '%';
    if (cubuk) cubuk.classList.toggle('ana2-asim', asim);
    durum.innerHTML = asim
      ? '<span class="ana2-durum--asim">✕ Sınır dışı</span> — ölçüm örnek sınırı aşıyor; sahadayken fark edilir.'
      : '<span class="ana2-durum--ok">✓ Uygun</span> — sınır değerin içinde.';
  }

  giris.addEventListener('input', yaz);
  yaz();
})();

(function () {
  'use strict';

  var kutu = document.querySelector('[data-sorunlar]');
  if (!kutu) return;
  kutu.classList.add('ana3--js');

  var kartlar = Array.prototype.slice.call(kutu.querySelectorAll('[data-sorun]'));
  var metin = kutu.querySelector('[data-sorun-metin]');

  function guncelle() {
    var n = kartlar.filter(function (k) { return k.getAttribute('aria-pressed') === 'true'; }).length;
    metin.innerHTML = n === 0
      ? 'Size uyanları işaretleyin; Düzlem\'in nasıl çözdüğünü görün.'
      : '<b>' + n + ' sorununuzu</b> Düzlem tek sistemde çözüyor. Ücretsiz demoda kendi formatınızla görün.';
  }

  kartlar.forEach(function (k) {
    k.addEventListener('click', function () {
      k.setAttribute('aria-pressed', k.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      guncelle();
    });
  });
})();

(function () {
  'use strict';

  var sec = document.querySelector('select[data-ekipman-ara]');
  if (!sec) return;

  function katla(s) {
    return (s || '').toLocaleLowerCase('tr-TR')
      .replace(/̇/g, '').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }

  var ogeler = [];
  Array.prototype.forEach.call(sec.querySelectorAll('option'), function (o) {
    if (!o.value) return;
    var grup = o.parentNode.tagName === 'OPTGROUP' ? o.parentNode.label : '';
    ogeler.push({ deger: o.value, ad: o.textContent, grup: grup, iz: katla(o.textContent + ' ' + grup) });
  });

  var kimlik = sec.id;
  var kutu = document.createElement('div');
  kutu.className = 'ekipman-ara';
  var giris = document.createElement('input');
  giris.type = 'text';
  giris.id = kimlik + '-ara';
  giris.autocomplete = 'off';
  giris.spellcheck = false;
  giris.placeholder = 'Yazarak arayın: forklift, iskele, kompresör…';
  giris.setAttribute('role', 'combobox');
  giris.setAttribute('aria-autocomplete', 'list');
  giris.setAttribute('aria-expanded', 'false');
  giris.setAttribute('aria-controls', kimlik + '-liste');
  var liste = document.createElement('ul');
  liste.id = kimlik + '-liste';
  liste.className = 'ekipman-ara__liste';
  liste.setAttribute('role', 'listbox');
  liste.hidden = true;
  kutu.appendChild(giris);
  kutu.appendChild(liste);

  sec.hidden = true;
  sec.required = false;
  sec.parentNode.insertBefore(kutu, sec);
  var etiket = document.querySelector('label[for="' + kimlik + '"]');
  if (etiket) etiket.htmlFor = giris.id;
  if (sec.selectedIndex > 0) giris.value = sec.options[sec.selectedIndex].textContent;

  var gorunen = [];
  var etkin = -1;

  function kapat() {
    liste.hidden = true;
    giris.setAttribute('aria-expanded', 'false');
    giris.removeAttribute('aria-activedescendant');
    etkin = -1;
  }

  function isaretle(i) {
    var lar = liste.querySelectorAll('[role=option]');
    if (etkin >= 0 && lar[etkin]) lar[etkin].setAttribute('aria-selected', 'false');
    etkin = i;
    if (i >= 0 && lar[i]) {
      lar[i].setAttribute('aria-selected', 'true');
      giris.setAttribute('aria-activedescendant', lar[i].id);
      lar[i].scrollIntoView({ block: 'nearest' });
    }
  }

  function sec_(o) {
    sec.value = o.deger;
    giris.value = o.ad;
    giris.setCustomValidity('');
    kapat();
  }

  function ciz() {
    var parcalar = katla(giris.value).split(' ').filter(Boolean);
    gorunen = ogeler.filter(function (o) {
      return parcalar.every(function (p) { return o.iz.indexOf(p) !== -1; });
    });
    liste.innerHTML = '';
    etkin = -1;
    if (!gorunen.length) {
      var bos = document.createElement('li');
      bos.className = 'ekipman-ara__bos';
      bos.innerHTML = 'Eşleşen ekipman yok. Tüm liste <a href="/mevzuat/periyodik-kontrol-periyot-tablosu">periyot tablosunda</a>.';
      liste.appendChild(bos);
    }
    gorunen.forEach(function (o, i) {
      var li = document.createElement('li');
      li.id = kimlik + '-s' + i;
      li.className = 'ekipman-ara__oge';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.textContent = o.ad;
      var k = document.createElement('small');
      k.textContent = o.grup;
      li.appendChild(k);

      li.addEventListener('mousedown', function (ev) { ev.preventDefault(); sec_(o); });
      liste.appendChild(li);
    });
    liste.hidden = false;
    giris.setAttribute('aria-expanded', 'true');
  }

  giris.addEventListener('input', function () {

    if (sec.selectedIndex <= 0 || sec.options[sec.selectedIndex].textContent !== giris.value) sec.value = '';
    giris.setCustomValidity('');
    ciz();
  });
  giris.addEventListener('focus', function () { if (!sec.value) ciz(); });
  giris.addEventListener('blur', kapat);
  giris.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (liste.hidden) ciz();
      if (!gorunen.length) return;
      var n = ev.key === 'ArrowDown' ? etkin + 1 : etkin - 1;
      isaretle((n + gorunen.length) % gorunen.length);
    } else if (ev.key === 'Enter' && !liste.hidden) {
      var o = etkin >= 0 ? gorunen[etkin] : (gorunen.length === 1 ? gorunen[0] : null);
      if (o) { ev.preventDefault(); sec_(o); }
    } else if (ev.key === 'Escape') {
      kapat();
    }
  });

  sec.form.addEventListener('submit', function (ev) {
    if (sec.value) return;

    var parcalar = katla(giris.value).split(' ').filter(Boolean);
    var es = parcalar.length ? ogeler.filter(function (o) {
      return parcalar.every(function (p) { return o.iz.indexOf(p) !== -1; });
    }) : [];
    if (es.length === 1) { sec_(es[0]); return; }
    ev.preventDefault();
    giris.setCustomValidity(es.length ? 'Listeden bir ekipman seçin.' : 'Ekipman adını yazıp listeden seçin.');
    giris.reportValidity();
    ciz();
  });
})();

(function () {
  'use strict';

  Array.prototype.forEach.call(document.querySelectorAll('textarea[data-gomme-kod]'), function (alan) {
    alan.value = alan.getAttribute('data-gomme-kod');
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-kopyala]'), function (btn) {
    var hedef = document.querySelector(btn.getAttribute('data-kopyala'));
    if (!hedef) return;
    var durum = btn.parentNode.querySelector('[data-kopyala-durum]');
    btn.hidden = false;

    function yaz(m) { if (durum) durum.textContent = m; }

    btn.addEventListener('click', function () {
      hedef.focus();
      hedef.select();
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(hedef.value).then(
          function () { yaz('Kopyalandı.'); },
          function () { yaz('Kod seçildi; Ctrl+C ile kopyalayın.'); }
        );
      } else {
        yaz('Kod seçildi; Ctrl+C ile kopyalayın.');
      }
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-yazdir]'), function (btn) {
    btn.hidden = false;
    btn.addEventListener('click', function () { window.print(); });
  });
})();

(function () {
  'use strict';

  var dugme = document.querySelector('[data-takip-ekle]');
  var liste = document.querySelector('[data-takip-satirlar]');
  if (!dugme || !liste) return;

  var EN_COK = 30;
  dugme.hidden = false;

  dugme.addEventListener('click', function () {
    var satirlar = liste.querySelectorAll('[data-takip-satir]');
    if (satirlar.length >= EN_COK) { dugme.disabled = true; return; }
    var yeni = satirlar[satirlar.length - 1].cloneNode(true);
    var no = satirlar.length + 1;

    yeni.classList.remove('is-error');
    Array.prototype.forEach.call(yeni.querySelectorAll('.takip-satir__hata'), function (h) { h.remove(); });
    yeni.querySelector('.takip-satir__no').textContent = no;
    Array.prototype.forEach.call(yeni.querySelectorAll('select, input'), function (alan) {
      var tur = alan.name.charAt(0);
      alan.id = 't-' + tur + '-' + no;
      alan.value = '';
    });
    Array.prototype.forEach.call(yeni.querySelectorAll('label'), function (l) {
      var tur = l.getAttribute('for').split('-')[1];
      l.setAttribute('for', 't-' + tur + '-' + no);
      l.textContent = l.textContent.replace(/^\d+/, no);
    });
    liste.appendChild(yeni);
    yeni.querySelector('select').focus();
    if (no >= EN_COK) { dugme.disabled = true; }
  });
})();

(function () {
  'use strict';

  var cubuk = document.querySelector('[data-cerez-bilgi]');
  if (!cubuk) { return; }

  function oku(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function yaz(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }

  function goster() {
    cubuk.hidden = false;
    void cubuk.offsetWidth;
    cubuk.classList.add('is-acik');
    document.dispatchEvent(new CustomEvent('dz:cerez', { detail: { acik: true } }));
  }
  function gizle() {
    cubuk.classList.remove('is-acik');
    window.setTimeout(function () { cubuk.hidden = true; }, 250);
    document.dispatchEvent(new CustomEvent('dz:cerez', { detail: { acik: false } }));
  }

  if (!cubuk.hasAttribute('data-cerez-onay')) {
    if (oku('dz-cerez-bilgi') !== null) { return; }
    goster();
    var tamam = cubuk.querySelector('[data-cerez-bilgi-tamam]');
    if (tamam) {
      tamam.addEventListener('click', function () { yaz('dz-cerez-bilgi', String(Date.now())); gizle(); });
    }
    return;
  }

  var ANAHTAR = 'dz-cerez-onay';
  var GECERLILIK_MS = 365 * 24 * 60 * 60 * 1000;
  var ads = cubuk.getAttribute('data-ads') || '';
  var gtm = cubuk.getAttribute('data-gtm') || '';
  var yuklendi = false;

  window.dataLayer = window.dataLayer || [];

  function gtag() { window.dataLayer.push(arguments); }

  function betik(src) {
    var s = document.createElement('script');
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  function karar() {
    var d = oku(ANAHTAR);
    if (!d) { return null; }
    var p = d.split('|');
    var zaman = parseInt(p[1], 10);
    if (!zaman || Date.now() - zaman > GECERLILIK_MS) { return null; }
    return p[0] === 'evet' ? 'evet' : 'hayir';
  }

  function yukle() {
    if (yuklendi) { return; }
    yuklendi = true;

    window.gtag = window.gtag || gtag;
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    gtag('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
    if (ads) {
      gtag('js', new Date());
      gtag('config', ads);
      betik('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ads));
    }
    if (gtm) {
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      betik('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(gtm));
    }

    var bekleyen = Array.isArray(window.dzOlaylar) ? window.dzOlaylar : [];
    window.dzOlaylar = { push: function (o) { gtag.apply(null, o); } };
    bekleyen.forEach(function (o) { gtag.apply(null, o); });
  }

  function googleCerezleriniSil() {
    var kok = window.location.hostname.replace(/^www\./, '');
    document.cookie.split(';').forEach(function (c) {
      var ad = c.split('=')[0].trim();
      if (!/^(_gcl_|_ga|_gid|_gat)/.test(ad)) { return; }
      ['', '; domain=' + kok, '; domain=.' + kok].forEach(function (alan) {
        document.cookie = ad + '=; Max-Age=0; path=/' + alan;
      });
    });
  }

  var k = karar();
  if (k === 'evet') { yukle(); } else if (k === null) { goster(); }

  var kabul = cubuk.querySelector('[data-cerez-kabul]');
  var red = cubuk.querySelector('[data-cerez-red]');

  if (kabul) {
    kabul.addEventListener('click', function () {
      yaz(ANAHTAR, 'evet|' + Date.now());
      gizle();
      yukle();
    });
  }
  if (red) {
    red.addEventListener('click', function () {
      var oncedenYuklu = yuklendi;
      yaz(ANAHTAR, 'hayir|' + Date.now());
      gizle();
      googleCerezleriniSil();

      if (oncedenYuklu) {
        gtag('consent', 'update', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
        window.location.reload();
      }
    });
  }

  document.querySelectorAll('[data-cerez-tercih]').forEach(function (d) {
    d.hidden = false;
    d.addEventListener('click', function () { goster(); });
  });
})();
