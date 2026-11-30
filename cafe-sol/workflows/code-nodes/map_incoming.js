// Map rows from the "Incoming reviews" spreadsheet (read-only: this workflow never writes to it)
// to the same shape as Get Mock Reviews: review_id, review_text, rating, posted_at, google_url.
// - review_date empty or unreadable -> now
// - review_id empty -> generated, stable per row: IN-<row>-<hash of text|date|rating>
const now = DateTime.now().setZone('Europe/Madrid');

function parseDate(v) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  if (typeof v === 'number' && Number.isFinite(v)) {
    // Google Sheets serial date (days since 1899-12-30)
    return new Date(Math.round((v - 25569) * 86400000)).toISOString();
  }
  const s = String(v).trim();
  const dmy = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?$/);
  if (dmy) {
    const dt = DateTime.fromObject(
      { year: +dmy[3], month: +dmy[2], day: +dmy[1], hour: +(dmy[4] || 0), minute: +(dmy[5] || 0) },
      { zone: 'Europe/Madrid' },
    );
    if (dt.isValid) return dt.toUTC().toISO();
  }
  const iso = DateTime.fromISO(s, { zone: 'Europe/Madrid' });
  if (iso.isValid) return iso.toUTC().toISO();
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const out = [];
$input.all().forEach((item, idx) => {
  const r = item.json;
  const rawId = String(r.review_id ?? '').trim();
  const text = String(r.review_text ?? '');
  if (!rawId && !text.trim()) return; // blank row
  const date = parseDate(r.review_date);
  const rating = Number(r.rating);
  out.push({
    json: {
      review_id: rawId || 'IN-' + (r.row_number ?? idx) + '-' + hash(text + '|' + String(r.review_date ?? '') + '|' + String(r.rating ?? '')),
      review_text: text,
      rating: Number.isFinite(rating) ? rating : null,
      posted_at: date || now.toUTC().toISO(),
      google_url: '',
      review_id_generated: !rawId,
      review_date_defaulted: !date,
    },
    pairedItem: { item: idx },
  });
});
return out;
