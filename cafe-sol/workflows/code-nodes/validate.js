// Parse and validate the model's JSON against the PRD §12 output spec.
// Invalid output => needs_check = true => treated as urgent (safe default).
// Consistency check (category is never changed):
//   routine  + hygiene/allergy topic => needs_check = true, flag urgent_topic_not_urgent
//   positive + hygiene/allergy topic => flag urgent_topic_positive only (prompt rule R4)
const CATS = ['urgent', 'routine', 'positive'];
const REASONS = ['hygiene', 'allergy', 'staff_identified'];
const TOPICS = ['hygiene', 'allergy', 'service_speed', 'order_error', 'staff_attitude', 'staff_praise', 'food_quality', 'drink_quality', 'price', 'atmosphere'];
const LANGS = ['es', 'ca', 'en', 'fr', 'other'];
const MODEL = 'models/gemini-3.5-flash-lite';
const PROMPT_VERSION = 'v3';
const URGENT_TOPICS = ['hygiene', 'allergy'];

const now = DateTime.now().setZone('Europe/Madrid');

// Working hours (PRD v0.7 §7): Mon–Sat 08:00–20:00, Sun 09:00–15:00.
function isOpen(dt) {
  const h = dt.hour + dt.minute / 60;
  if (dt.weekday === 7) return h >= 9 && h < 15;
  return h >= 8 && h < 20;
}

function collectText(node) {
  if (node == null || typeof node !== 'object') return '';
  if (Array.isArray(node)) return node.map(collectText).join('');
  if (Array.isArray(node.parts)) {
    return node.parts.map((p) => (p && typeof p.text === 'string' && !p.thought ? p.text : '')).join('');
  }
  let s = '';
  for (const k of Object.keys(node)) s += collectText(node[k]);
  return s;
}

function extractText(j) {
  for (const k of ['merged_response', 'mergedResponse', 'text', 'output', 'response']) {
    if (typeof j[k] === 'string' && j[k].trim()) return j[k];
  }
  return collectText(j);
}

function parse(raw) {
  let s = String(raw ?? '').trim();
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a === -1 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}

function validate(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return ['not a JSON object'];
  const errs = [];
  if (!CATS.includes(o.category)) errs.push('category');
  if (!Array.isArray(o.urgent_reasons) || !o.urgent_reasons.every((r) => REASONS.includes(r))) errs.push('urgent_reasons');
  if (!Array.isArray(o.topics) || !o.topics.every((t) => TOPICS.includes(t))) errs.push('topics');
  if (typeof o.staff_identified !== 'boolean') errs.push('staff_identified');
  if (!LANGS.includes(o.language)) errs.push('language');
  if (typeof o.summary !== 'string') errs.push('summary');
  if (typeof o.needs_check !== 'boolean') errs.push('needs_check');
  return errs;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const REASON_LABEL = { hygiene: 'hygiene / illness', allergy: 'allergy / dietary error', staff_identified: 'staff member identified' };

// Alert body for Jordi (and Laura on Mon/Tue). No draft reply here (PRD rule 8).
function alertBody(r) {
  const lines = [];
  if (r.parse_error) {
    lines.push('⚠️ <b>Review needs a human check – Café Sol</b>');
    lines.push('AI could not classify: please read.');
  } else {
    lines.push('🚨 <b>Urgent review – Café Sol</b>');
    if (r.needs_check) lines.push('The AI was unsure about this one: please read.');
  }
  lines.push('');
  if (r.urgent_reasons.length) lines.push('<b>Why:</b> ' + r.urgent_reasons.map((x) => REASON_LABEL[x] || x).join(', '));
  const stars = Number.isFinite(r.rating) && r.rating > 0 ? '★'.repeat(r.rating) + ' ' : '';
  const age = r.age_days === 0 ? 'today' : r.age_days === 1 ? '1 day ago' : r.age_days + ' days ago';
  lines.push('<b>Rating:</b> ' + stars + '(' + r.rating + '/5) · posted ' + age);
  if (!r.parse_error && r.summary) lines.push('<b>Summary:</b> ' + esc(r.summary));
  lines.push('');
  lines.push('<b>Review:</b> <i>' + esc(r.review_text_clean) + '</i>');
  lines.push('');
  lines.push('Ref: ' + r.review_id);
  return lines.join('\n');
}

const items = $input.all();
const out = [];

for (let i = 0; i < items.length; i++) {
  const src = $('Review or Held Message?').itemMatching(i).json;
  const raw = extractText(items[i].json);
  const parsed = parse(raw);
  const errs = validate(parsed);
  const valid = errs.length === 0;

  const c = valid
    ? parsed
    : { category: 'urgent', urgent_reasons: [], topics: [], staff_identified: false, language: 'other', summary: '', needs_check: true };

  const urgentTopic = valid && c.topics.some((t) => URGENT_TOPICS.includes(t));
  const consistencyFlag = !urgentTopic ? ''
    : c.category === 'routine' ? 'urgent_topic_not_urgent'
    : c.category === 'positive' ? 'urgent_topic_positive'
    : '';

  const needsCheck = c.needs_check === true || !valid || consistencyFlag === 'urgent_topic_not_urgent';
  const effectiveUrgent = c.category === 'urgent' || needsCheck;
  const recent = src.age_days <= 14;
  const isAlert = effectiveUrgent && recent;
  const openNow = isOpen(now);

  const rec = {
    review_id: src.review_id,
    batch_no: src.batch_no,
    rating: src.rating,
    age_days: src.age_days,
    posted_at: src.posted_at,
    google_url: src.google_url,
    review_text_clean: src.review_text_clean,
    category: c.category,
    urgent_reasons: c.urgent_reasons,
    topics: c.topics,
    staff_identified: c.staff_identified,
    language: c.language,
    summary: c.summary,
    needs_check: needsCheck,
    consistency_flag: consistencyFlag,
    parse_error: !valid,
    validation_errors: errs,
    raw_model_output: valid ? '' : String(raw).slice(0, 500),
    is_alert: isAlert,
    open_now: openNow,
    alert_status: isAlert ? (openNow ? 'sending' : 'held') : (effectiveUrgent ? 'not_alerted_older_than_14d' : 'not_alerted'),
    classified_at: now.toISO(),
    model: MODEL + ' / prompt ' + PROMPT_VERSION,
  };
  rec.alert_body = isAlert ? alertBody(rec) : '';
  out.push({ json: rec, pairedItem: { item: i } });
}

return out;
