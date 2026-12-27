/* =====================================================
   STEP1 STORE — reservationssidan för kalendern (/kalender)
   =====================================================
   Svenskan står i kalender.html, engelskan här. Formuläret
   går till functions/kalender.js som mejlar ayman@step1film.se.
   Når vi inte servern får kunden ett färdigskrivet mejl.
   ===================================================== */
(function () {
  'use strict';

  const API = 'https://step1film.netlify.app/.netlify/functions/kalender';
  const MEJL = 'ayman@step1film.se';

  const EN = {
    shop: 'To the store', sub: 'Calendar 2027',
    lead: 'A wall calendar with photographs by Marina Hassdo and Ayman Hassdo. A new picture for every month and room for your own notes. With week numbers, name days, public holidays and local dates for Vaggeryd municipality.',
    price: 'per calendar, including VAT and shipping within Sweden',
    f1: 'Your reservation is binding and you pay only when you receive your calendar.',
    f2: 'We email you the delivery date and payment method.',
    f3: 'Estimated delivery within 10 days of your confirmation.',
    name: 'Name', email: 'Email', city: 'Town', qty: 'Quantity', msg: 'Message (optional)',
    send: 'Buy – pay on delivery',
    angra: 'You have a 14-day right of withdrawal from the day you receive the calendar.',
    gdpr: 'We only use your details to handle your calendar.',
    policy: 'Privacy policy', terms: 'Terms of purchase', returns: 'Returns & right of withdrawal'
  };
  const SVAR = {
    sv: {
      saknas: 'Fyll i namn, e-post och ort.', epost: 'Kontrollera e-postadressen.',
      antal: 'Välj mellan 1 och 20 kalendrar.', skickar: 'Skickar …',
      ok: 'Tack! Din reservation är mottagen. Vi mejlar dig leveransdatum och betalsätt.',
      fel: 'Det gick inte att skicka just nu.', mejla: 'Skicka som mejl i stället'
    },
    en: {
      saknas: 'Please fill in name, email and town.', epost: 'Please check the email address.',
      antal: 'Choose between 1 and 20 calendars.', skickar: 'Sending …',
      ok: 'Thank you! We have your reservation and will email you the delivery date and payment method.',
      fel: 'It could not be sent right now.', mejla: 'Send it as an email instead'
    }
  };

  let lang = 'sv';
  try { if (localStorage.getItem('s1f_lang') === 'en') lang = 'en'; } catch (e) { /* lagringen blockerad */ }

  const form = document.getElementById('kalForm');
  const status = document.getElementById('kalStatus');
  const texter = [...document.querySelectorAll('[data-k]')].map((el) => ({ el, sv: el.textContent }));

  /* Bildspel: rullar av sig självt tills besökaren väljer bild själv */
  const bilder = [...document.querySelectorAll('.kal-scen img')].map((el) => ({ el, sv: el.alt, en: el.dataset.alt }));
  const tumrad = document.querySelector('.kal-tummar');
  let nu = 0;
  let klocka = null;
  const visaBild = (n) => {
    nu = (n + bilder.length) % bilder.length;
    bilder.forEach(({ el }, i) => { el.classList.toggle('aktiv', i === nu); el.setAttribute('aria-hidden', String(i !== nu)); });
    [...tumrad.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === nu)));
  };
  const valjBild = (n) => { clearInterval(klocka); visaBild(n); };
  bilder.forEach(({ el }, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    const tum = document.createElement('img');
    tum.src = el.src;
    tum.alt = '';
    b.appendChild(tum);
    b.addEventListener('click', () => valjBild(i));
    tumrad.appendChild(b);
  });
  visaBild(0);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) klocka = setInterval(() => visaBild(nu + 1), 4000);

  const scen = document.querySelector('.kal-scen');
  let svepX = 0;
  scen.addEventListener('touchstart', (e) => { svepX = e.changedTouches[0].clientX; }, { passive: true });
  scen.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - svepX;
    if (Math.abs(dx) > 30) valjBild(nu + (dx < 0 ? 1 : -1));
  }, { passive: true });

  function visaSprak() {
    document.documentElement.lang = lang;
    texter.forEach(({ el, sv }) => { el.textContent = (lang === 'en' && EN[el.dataset.k]) || sv; });
    bilder.forEach(({ el, sv, en }, i) => {
      el.alt = lang === 'en' ? en : sv;
      tumrad.children[i].setAttribute('aria-label', el.alt);
    });
    document.querySelectorAll('.lang-toggle button').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === lang);
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
    status.textContent = '';
  }
  document.querySelectorAll('.lang-toggle button').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('s1f_lang', lang); } catch (e) { /* lagringen blockerad */ }
    visaSprak();
  }));
  visaSprak();

  function sag(nyckel, sort) {
    status.textContent = SVAR[lang][nyckel];
    status.className = 'kal-status' + (sort ? ' kal-status--' + sort : '');
  }

  function mejllank(d) {
    const a = document.createElement('a');
    a.href = `mailto:${MEJL}?subject=${encodeURIComponent(`Kalender 2027 — ${d.qty} st — ${d.name}, ${d.city}`)}`
      + `&body=${encodeURIComponent(`Antal: ${d.qty}\nNamn: ${d.name}\nE-post: ${d.email}\nOrt: ${d.city}\nHälsning: ${d.message || '—'}`)}`;
    a.textContent = SVAR[lang].mejla;
    return a;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = {};
    new FormData(form).forEach((v, k) => { d[k] = String(v).trim(); });
    d.qty = Number(d.qty);
    d.lang = lang;

    if (!d.name || !d.email || !d.city) return sag('saknas', 'fel');
    if (!/^[^@\s<>,;]+@[^@\s<>,;]+\.[^@\s<>,;]+$/.test(d.email)) return sag('epost', 'fel');
    if (!Number.isInteger(d.qty) || d.qty < 1 || d.qty > 20) return sag('antal', 'fel');

    const knapp = form.querySelector('[type=submit]');
    knapp.disabled = true;
    sag('skickar');
    try {
      const r = await fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d)
      });
      if (!r.ok) throw new Error(String(r.status));
      form.reset();
      sag('ok', 'ok');
    } catch (err) {
      sag('fel', 'fel');
      status.append(' ', mejllank(d));
    } finally {
      knapp.disabled = false;
    }
  });
})();
