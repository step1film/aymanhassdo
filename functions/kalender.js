/* =====================================================
   STEP1 STORE — reservation av kalendern 2027
   =====================================================
   Tar emot formuläret på /kalender och mejlar det till
   ayman@step1film.se. Ingen betalning och ingen Printful-
   order: kalendern trycks för sig, och antalet räknas ihop
   ur mejlen. Antal och namn står därför i ämnesraden.

   Miljövariabler: samma som collab.js
     RESEND_API_KEY + EMAIL_FROM, annars MAIL_ACCOUNTS (SMTP).
   Saknas båda, eller går det fel, får kunden mejladressen.
   ===================================================== */
'use strict';

const { corsHeaders, isForeignOrigin, json, skapaSpärr, clientIp } = require('./_lib/http');

const TILL = 'ayman@step1film.se';
const MAX_ANTAL = 20;
const PRIS = 349; // kr per kalender, inkl. moms och frakt. Står även i kalender.html och shop.js (KALENDER).
const spärrad = skapaSpärr({ windowMs: 15 * 60 * 1000, max: 5 });

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** En rad: radbrytningar bort, så inget kan smyga in i ämnesraden. */
const rad = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

/** "STEP1FILM <shop@…>" → "shop@…" (SMTP slår upp den rena adressen) */
function avsandaradress() {
  const s = String(process.env.EMAIL_FROM || '');
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim() || TILL;
}

async function skicka({ amne, text, html, svaraTill }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (apiKey && from) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [TILL], reply_to: svaraTill, subject: amne, text, html })
    });
    if (!res.ok) throw new Error(`Resend svarade ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return;
  }
  const M = require('./_lib/mail');
  if (!M.konfigurerad()) throw new Error('E-post är inte konfigurerad.');
  await M.skickaBrev({ fran: M.avsandare(avsandaradress()), till: TILL, amne, text, html, svaraTill });
}

exports.handler = async (event) => {
  const cors = corsHeaders(event, 'POST, OPTIONS');
  if (isForeignOrigin(event)) return json(403, cors, { error: 'Otillåtet ursprung.' });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: cors, body: '' };
  if (event.httpMethod !== 'POST') return json(405, cors, { error: 'Method not allowed' });

  let d;
  try { d = JSON.parse(event.body || '{}'); } catch { d = null; }
  if (!d || typeof d !== 'object') return json(400, cors, { error: 'Ogiltig JSON.' });

  // Robotfälla — människor ser aldrig fältet. Svara ok utan att skicka.
  if (rad(d.company, 10)) return json(200, cors, { ok: true });

  const namn = rad(d.name, 120);
  const epost = rad(d.email, 160);
  const ort = rad(d.city, 80);
  const antal = Number(d.qty);
  const hälsning = String(d.message == null ? '' : d.message).trim().slice(0, 1000);

  if (!namn || !ort) return json(400, cors, { error: 'Fyll i namn och ort.' });
  if (!/^[^@\s<>,;]+@[^@\s<>,;]+\.[^@\s<>,;]+$/.test(epost)) return json(400, cors, { error: 'Ogiltig e-postadress.' });
  if (!Number.isInteger(antal) || antal < 1 || antal > MAX_ANTAL) {
    return json(400, cors, { error: `Antalet måste vara mellan 1 och ${MAX_ANTAL}.` });
  }
  if (spärrad(clientIp(event) || 'okänd')) return json(429, cors, { error: 'För många försök. Vänta en stund.' });

  const rader = [['Antal', `${antal} st`], ['Summa', `${antal * PRIS} kr inkl. frakt`], ['Namn', namn], ['E-post', epost], ['Ort', ort], ['Hälsning', hälsning || '—'],
    ['Språk', d.lang === 'en' ? 'engelska' : 'svenska']];
  const slut = 'Bindande reservation, betalas vid leverans. Svara på mejlet med leveransdatum och betalsätt, och be om leveransadressen.';

  try {
    await skicka({
      amne: `Kalender 2027 — ${antal} st — ${namn}, ${ort}`,
      svaraTill: epost,
      text: ['Ny kalenderreservation', '', ...rader.map(([k, v]) => `${k}: ${v}`), '', slut].join('\n'),
      html: `<div style="font:400 15px/1.6 Helvetica,Arial,sans-serif;color:#111;max-width:560px">
<p><strong>Ny kalenderreservation</strong></p>
${rader.map(([k, v]) => `<p style="margin:0;white-space:pre-wrap"><span style="color:#6b6b6b">${k}:</span> ${esc(v)}</p>`).join('\n')}
<p style="color:#6b6b6b">${slut}</p></div>`
    });
  } catch (err) {
    console.error('[kalender] Mejlet gick inte iväg:', String((err && err.message) || err));
    return json(502, cors, { error: 'Kunde inte skicka just nu.' });
  }
  return json(200, cors, { ok: true });
};
