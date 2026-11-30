// Facts come from code, judgements from the AI (PRD §12).
// 1) Drop duplicate review IDs inside this batch.
// 2) Skip reviews already in the log (except ones whose AI call failed: retry those).
// 3) Compute age_days from posted_at.
// 4) Remove emails and phone numbers before any AI call (GDPR guardrail).
// 5) Oldest first, cap the run (max_per_run) and number the batches of batch_size
//    (Gemini limit: 14 calls per minute; the main workflow waits 1 min between batches).
// Two sources: the schedule path (Config -> Get Mock Reviews) and the
// "Incoming reviews" Sheets trigger path (Map Incoming Rows), which skips Config.
function readConfig() {
  try { if ($('Config').isExecuted) return $('Config').first().json; } catch (e) {}
  const o = {};
  for (const a of (($('Config').params.assignments || {}).assignments || [])) o[a.name] = a.value;
  return o;
}
function ran(name) {
  try { return $(name).isExecuted; } catch (e) { return false; }
}
const cfg = readConfig();
const BATCH = Number(cfg.batch_size) || 14;
const MAX = Number(cfg.max_per_run) || 280;

const reviews = (ran('Map Incoming Rows') ? $('Map Incoming Rows') : $('Get Mock Reviews')).all().map(i => i.json);
const logRows = $('Get Review Log').all().map(i => i.json).filter(r => r && r.review_id);

const logById = {};
for (const r of logRows) logById[r.review_id] = r;

const stripPii = (t) => String(t ?? '')
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email removed]')
  .replace(/(?:\+|00)?\d[\d\s().-]{7,}\d/g, (m) => (m.replace(/\D/g, '').length >= 9 ? '[phone removed]' : m));

const nowMs = Date.now();
const seen = new Set();
const todo = [];

for (const r of reviews) {
  const id = String(r.review_id ?? '').trim();
  if (!id || seen.has(id)) continue;
  seen.add(id);

  const prior = logById[id];
  if (prior && prior.alert_status !== 'ai_failed') continue;

  const postedMs = new Date(r.posted_at).getTime();
  // Unknown date: treat as today (safe default: it can still alert).
  const ageDays = Number.isFinite(postedMs) ? Math.max(0, Math.floor((nowMs - postedMs) / 86400000)) : 0;

  todo.push({
    review_id: id,
    rating: Number(r.rating),
    posted_at: r.posted_at,
    posted_ms: Number.isFinite(postedMs) ? postedMs : nowMs,
    age_days: ageDays,
    google_url: r.google_url ?? '',
    review_text_clean: stripPii(r.review_text),
    prior_fail_count: prior ? Number(prior.ai_fail_count ?? 0) : 0,
  });
}

// Oldest first, so nothing is starved; anything over the cap waits for the next poll.
todo.sort((a, b) => a.posted_ms - b.posted_ms);
const thisRun = todo.slice(0, MAX);

return thisRun.map((r, idx) => {
  const { posted_ms, ...rest } = r;
  return {
    json: {
      ...rest,
      kind: 'review',
      batch_no: Math.floor(idx / BATCH) + 1,
      dry_run: cfg.dry_run === true,
      deferred_to_next_poll: Math.max(0, todo.length - MAX),
    },
  };
});
