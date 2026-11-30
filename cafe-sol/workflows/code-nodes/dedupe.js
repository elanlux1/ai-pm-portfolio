// Facts come from code, judgements from the AI (PRD §12).
// 1) Drop duplicate review IDs inside this batch.
// 2) Skip reviews already in the log (except ones whose AI call failed: retry those).
// 3) Compute age_days from posted_at.
// 4) Remove emails and phone numbers before any AI call (GDPR guardrail).
const reviews = $('Get Mock Reviews').all().map(i => i.json);
const logRows = $('Get Review Log').all().map(i => i.json).filter(r => r && r.review_id);

const logById = {};
for (const r of logRows) logById[r.review_id] = r;

const stripPii = (t) => String(t ?? '')
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email removed]')
  .replace(/(?:\+|00)?\d[\d\s().-]{7,}\d/g, (m) => (m.replace(/\D/g, '').length >= 9 ? '[phone removed]' : m));

const nowMs = Date.now();
const seen = new Set();
const out = [];

for (const r of reviews) {
  const id = String(r.review_id ?? '').trim();
  if (!id || seen.has(id)) continue;
  seen.add(id);

  const prior = logById[id];
  if (prior && prior.alert_status !== 'ai_failed') continue;

  const postedMs = new Date(r.posted_at).getTime();
  // Unknown date: treat as today (safe default: it can still alert).
  const ageDays = Number.isFinite(postedMs) ? Math.max(0, Math.floor((nowMs - postedMs) / 86400000)) : 0;

  out.push({
    json: {
      review_id: id,
      rating: Number(r.rating),
      posted_at: r.posted_at,
      age_days: ageDays,
      google_url: r.google_url ?? '',
      review_text_clean: stripPii(r.review_text),
      prior_fail_count: prior ? Number(prior.ai_fail_count ?? 0) : 0,
    },
  });
}

return out;
