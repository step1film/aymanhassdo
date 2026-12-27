/* =====================================================
   STEP1 STORE — ordermejl för varor vi trycker och levererar själva
   =====================================================
   Kalendern går inte till Printful. När den är betald skickas
   därför adress och antal till ayman@step1film.se, som beställer
   trycket och kör ut leveransen.

   Miljövariabler: RESEND_API_KEY + EMAIL_FROM, annars
   MAIL_ACCOUNTS (SMTP) — samma som orderbekräftelsen.
   ===================================================== */
'use strict';

const TILL = 'ayman@step1film.se';

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** En rad: radbrytningar bort, så inget kan smyga in i ämnesraden. */
const rad = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

/** "STEP1FILM <shop@…>" → "shop@…" (SMTP slår upp den rena adressen) */
function avsandaradress() {
  const s = String(process.env.EMAIL_FROM || '');
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim() || TILL;
}

/** Kastar Error om mejlet inte gick iväg. */
async function mejlaEgenOrder(order) {
  const r = order.recipient || {};
  const egna = order.lines.filter((l) => l.egen);
  const antal = egna.reduce((n, l) => n + l.qty, 0);
  const rader = [
    ...egna.map((l) => [l.name, `${l.qty} st, ${l.lineTotal} kr (betalt)`]),
    ['Order', order.reference],
    ['Namn', r.name],
    ['Adress', [r.address1, r.address2, `${r.zip || ''} ${r.city || ''}`].filter(Boolean).join(', ')],
    ['Telefon', r.phone || '—'],
    ['E-post', r.email],
    ['Meddelande', r.notes || '—']
  ];
  const ovrigt = order.lines.some((l) => !l.egen) ? 'Resten av ordern trycks och skickas av Printful.' : '';
  // Avsändaren är vår egen adress, och Svara i admin går dit
  const slut = `Skriv till kunden på ${rad(r.email)}. Svara-knappen i admin går till dig själv. ${ovrigt}`.trim();
  const amne = rad(`${egna[0].name} — ${antal} st — ${r.name}, ${r.city}`);
  const text = ['Betald order att trycka och leverera', '', ...rader.map(([k, v]) => `${k}: ${v}`), '', slut].join('\n').trim();
  // Ingen textfärg: admins inkorg är mörk, och svart text syns inte där
  const html = `<div style="font:400 15px/1.6 Helvetica,Arial,sans-serif;max-width:560px">
<p><strong>Betald order att trycka och leverera</strong></p>
${rader.map(([k, v]) => `<p style="margin:0;white-space:pre-wrap"><strong>${esc(k)}:</strong> ${esc(v)}</p>`).join('\n')}
<p>${esc(slut)}</p></div>`;

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (apiKey && from) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [TILL], reply_to: r.email, subject: amne, text, html })
    });
    if (!res.ok) throw new Error(`Resend svarade ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return;
  }
  const M = require('./mail');
  if (!M.konfigurerad()) throw new Error('E-post är inte konfigurerad.');
  await M.skickaBrev({ fran: M.avsandare(avsandaradress()), till: TILL, amne, text, html, svaraTill: r.email });
}

module.exports = { mejlaEgenOrder };
