/* =====================================================
   STEP1 STORE — kalenderns sida (/kalender)
   =====================================================
   Svenskan står i kalender.html, engelskan här. Köpknappen
   är ett vanligt formulär till /store, se handleKop i shop.js.
   ===================================================== */
(function () {
  'use strict';

  const EN = {
    shop: 'To the store', sub: 'Calendar 2027',
    lead: 'An A4 wall calendar with photographs by Marina Hassdo and Ayman Hassdo. A new picture for every month and room for your own notes. The calendar is tailored to important dates in Vaggeryd municipality and has week numbers, name days and public holidays.',
    price: 'per calendar, including VAT and shipping within Sweden',
    f1: 'Pay securely by card or Klarna at checkout.',
    f2: 'Delivery within 10 days of your order.',
    f3: '14-day right of withdrawal from the day you receive the calendar.',
    qty: 'Quantity', send: 'Buy and pay', ship: 'Shipping & delivery',
    policy: 'Privacy policy', terms: 'Terms of purchase', returns: 'Returns & right of withdrawal'
  };

  let lang = 'sv';
  try { if (localStorage.getItem('s1f_lang') === 'en') lang = 'en'; } catch (e) { /* lagringen blockerad */ }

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
  }
  document.querySelectorAll('.lang-toggle button').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('s1f_lang', lang); } catch (e) { /* lagringen blockerad */ }
    visaSprak();
  }));
  visaSprak();
})();
