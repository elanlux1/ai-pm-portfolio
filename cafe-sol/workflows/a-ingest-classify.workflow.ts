import { workflow, node, trigger, sticky, ifElse, splitInBatches, nextBatch, expr } from '@n8n/workflow-sdk';

const TBL_MOCK = { __rl: true, mode: 'id', value: 'YOUR_TABLE_ID', cachedResultName: 'cafe_sol_mock_reviews' };
const TBL_LOG = { __rl: true, mode: 'id', value: 'YOUR_TABLE_ID', cachedResultName: 'cafe_sol_review_log' };
const TBL_HELD = { __rl: true, mode: 'id', value: 'YOUR_TABLE_ID', cachedResultName: 'cafe_sol_held_alerts' };
const SUB = { __rl: true, mode: 'id', value: 'YOUR_SUBWORKFLOW_ID', cachedResultName: 'Café Sol · Review Radar · Process review batch' };

const scheduleTrigger = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.4,
  config: {
    name: 'Every 30 min, 07:00-21:00',
    parameters: { rule: { interval: [ { field: 'cronExpression', expression: '0,30 7-20 * * *' }, { field: 'cronExpression', expression: '0 21 * * *' } ] } },
    position: [0, 200]
  },
  output: [{}]
});

const manualTrigger = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: { name: 'Manual test run', position: [0, 400] },
  output: [{}]
});

const config = node({
  type: 'n8n-nodes-base.set',
  version: 3.4,
  config: {
    name: 'Config',
    parameters: {
      mode: 'manual',
      includeOtherFields: false,
      assignments: { assignments: [
        { id: 'cfg-dry', name: 'dry_run', value: true, type: 'boolean' },
        { id: 'cfg-batch', name: 'batch_size', value: 14, type: 'number' },
        { id: 'cfg-max', name: 'max_per_run', value: 280, type: 'number' }
      ] }
    },
    position: [240, 300]
  },
  output: [{ dry_run: true, batch_size: 14, max_per_run: 280 }]
});

const getHeld = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Get Held Alerts',
    parameters: { resource: 'row', operation: 'get', dataTableId: TBL_HELD, matchType: 'allConditions', filters: { conditions: [ { keyName: 'status', condition: 'eq', keyValue: 'held' } ] }, returnAll: true },
    position: [480, 0]
  },
  output: [{ id: 1, review_id: 'GS-03', alert_body: 'body', status: 'held' }]
});

const releaseHeld = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Release Held Alerts If Open',
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "// Night alerts are held until opening time (PRD §5).\n// Chat IDs are never put on items: the Telegram node resolves them by recipient name.\n// Runs on every poll: if the café is open now, release every held alert to the batch\n// sub-workflow (kind = 'send'), which handles dry run, Telegram, fallback and logging.\n// Recipients follow the day of sending (Mon + Tue: Jordi AND Laura).\nconst cfg = $('Config').first().json;\nconst now = DateTime.now().setZone('Europe/Madrid');\n\nfunction isOpen(dt) {\n  const h = dt.hour + dt.minute / 60;\n  if (dt.weekday === 7) return h >= 9 && h < 15;\n  return h >= 8 && h < 20;\n}\nif (!isOpen(now)) return [];\n\nconst recipients = [{ name: 'Jordi' }];\nif (now.weekday === 1 || now.weekday === 2) recipients.push({ name: 'Laura' });\nconst names = recipients.map((r) => r.name).join(', ');\n\nconst out = [];\n$input.all().forEach((item, i) => {\n  if (!item.json.review_id || item.json.status !== 'held') return;\n  for (const r of recipients) {\n    out.push({\n      json: {\n        kind: 'send',\n        dry_run: cfg.dry_run === true,\n        review_id: item.json.review_id,\n        recipient_name: r.name,\n        recipients: names,\n        source: 'held',\n        text: 'For: <b>' + r.name + '</b>\\n⏰ Arrived outside opening hours, held until now.\\n\\n' + item.json.alert_body,\n      },\n      pairedItem: { item: i },\n    });\n  }\n});\nreturn out;\n" },
    position: [720, 0]
  },
  output: [{ kind: 'send', dry_run: true, review_id: 'GS-03', recipient_name: 'Jordi', recipients: 'Jordi', source: 'held', text: 'msg' }]
});

const markReleased = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Mark Held Alert Released',
    parameters: {
      resource: 'row', operation: 'update', dataTableId: TBL_HELD, matchType: 'allConditions',
      filters: { conditions: [ { keyName: 'review_id', condition: 'eq', keyValue: expr('{{ $json.review_id }}') }, { keyName: 'status', condition: 'eq', keyValue: 'held' } ] },
      columns: {
        mappingMode: 'defineBelow',
        value: { status: 'released', released_at: expr('{{ $now.toISO() }}') },
        matchingColumns: [],
        schema: [
          { id: 'status', displayName: 'status', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'released_at', displayName: 'released_at', required: false, defaultMatch: false, display: true, type: 'dateTime', canBeUsedToMatch: true }
        ]
      }
    },
    position: [960, -120]
  },
  output: [{ id: 1 }]
});

const sendHeld = node({
  type: 'n8n-nodes-base.executeWorkflow',
  version: 1.4,
  config: {
    name: 'Send Held Alerts (Sub-workflow)',
    parameters: { source: 'database', workflowId: SUB, mode: 'once', options: { waitForSubWorkflow: true } },
    position: [960, 60]
  },
  output: [{ id: 1 }]
});

const getMock = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Get Mock Reviews',
    parameters: { resource: 'row', operation: 'get', dataTableId: TBL_MOCK, returnAll: true },
    position: [480, 400]
  },
  output: [{ id: 1, review_id: 'GS-03', review_text: 'Encontré un pelo en mi croissant. Asqueroso.', rating: 1, posted_at: '2026-11-27T08:00:00.000Z', google_url: '' }]
});

const getLog = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Get Review Log',
    executeOnce: true,
    alwaysOutputData: true,
    parameters: { resource: 'row', operation: 'get', dataTableId: TBL_LOG, returnAll: true },
    position: [720, 400]
  },
  output: [{ id: 1, review_id: 'GS-01', alert_status: 'not_alerted', ai_fail_count: 0 }]
});

const dedupe = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Dedupe, Add Facts & Strip PII',
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "// Facts come from code, judgements from the AI (PRD §12).\n// 1) Drop duplicate review IDs inside this batch.\n// 2) Skip reviews already in the log (except ones whose AI call failed: retry those).\n// 3) Compute age_days from posted_at.\n// 4) Remove emails and phone numbers before any AI call (GDPR guardrail).\n// 5) Oldest first, cap the run (max_per_run) and number the batches of batch_size\n//    (Gemini limit: 14 calls per minute; the main workflow waits 1 min between batches).\n// Two sources: the schedule path (Config -> Get Mock Reviews) and the\n// \"Incoming reviews\" Sheets trigger path (Map Incoming Rows), which skips Config.\nfunction readConfig() {\n  try { if ($('Config').isExecuted) return $('Config').first().json; } catch (e) {}\n  const o = {};\n  for (const a of (($('Config').params.assignments || {}).assignments || [])) o[a.name] = a.value;\n  return o;\n}\nfunction ran(name) {\n  try { return $(name).isExecuted; } catch (e) { return false; }\n}\nconst cfg = readConfig();\nconst BATCH = Number(cfg.batch_size) || 14;\nconst MAX = Number(cfg.max_per_run) || 280;\n\nconst reviews = (ran('Map Incoming Rows') ? $('Map Incoming Rows') : $('Get Mock Reviews')).all().map(i => i.json);\nconst logRows = $('Get Review Log').all().map(i => i.json).filter(r => r && r.review_id);\n\nconst logById = {};\nfor (const r of logRows) logById[r.review_id] = r;\n\nconst stripPii = (t) => String(t ?? '')\n  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}/gi, '[email removed]')\n  .replace(/(?:\\+|00)?\\d[\\d\\s().-]{7,}\\d/g, (m) => (m.replace(/\\D/g, '').length >= 9 ? '[phone removed]' : m));\n\nconst nowMs = Date.now();\nconst seen = new Set();\nconst todo = [];\n\nfor (const r of reviews) {\n  const id = String(r.review_id ?? '').trim();\n  if (!id || seen.has(id)) continue;\n  seen.add(id);\n\n  const prior = logById[id];\n  if (prior && prior.alert_status !== 'ai_failed') continue;\n\n  const postedMs = new Date(r.posted_at).getTime();\n  // Unknown date: treat as today (safe default: it can still alert).\n  const ageDays = Number.isFinite(postedMs) ? Math.max(0, Math.floor((nowMs - postedMs) / 86400000)) : 0;\n\n  todo.push({\n    review_id: id,\n    rating: Number(r.rating),\n    posted_at: r.posted_at,\n    posted_ms: Number.isFinite(postedMs) ? postedMs : nowMs,\n    age_days: ageDays,\n    google_url: r.google_url ?? '',\n    review_text_clean: stripPii(r.review_text),\n    prior_fail_count: prior ? Number(prior.ai_fail_count ?? 0) : 0,\n  });\n}\n\n// Oldest first, so nothing is starved; anything over the cap waits for the next poll.\ntodo.sort((a, b) => a.posted_ms - b.posted_ms);\nconst thisRun = todo.slice(0, MAX);\n\nreturn thisRun.map((r, idx) => {\n  const { posted_ms, ...rest } = r;\n  return {\n    json: {\n      ...rest,\n      kind: 'review',\n      batch_no: Math.floor(idx / BATCH) + 1,\n      dry_run: cfg.dry_run === true,\n      deferred_to_next_poll: Math.max(0, todo.length - MAX),\n    },\n  };\n});\n" },
    position: [960, 400]
  },
  output: [{ review_id: 'GS-03', rating: 1, posted_at: '2026-11-27T08:00:00.000Z', age_days: 3, google_url: '', review_text_clean: 'Encontré un pelo en mi croissant. Asqueroso.', prior_fail_count: 0, kind: 'review', batch_no: 1, dry_run: true, deferred_to_next_poll: 0 }]
});

const loop = splitInBatches({
  version: 3,
  config: { name: 'Loop Over 14 Reviews', parameters: { batchSize: 14, options: {} }, position: [1200, 400] }
});

const processBatch = node({
  type: 'n8n-nodes-base.executeWorkflow',
  version: 1.4,
  config: {
    name: 'Process Batch (Sub-workflow)',
    alwaysOutputData: true,
    parameters: { source: 'database', workflowId: SUB, mode: 'once', options: { waitForSubWorkflow: true } },
    position: [1440, 520]
  },
  output: [{ id: 1 }]
});

const lastBatch = ifElse({
  version: 2.2,
  config: {
    name: 'Last Batch?',
    executeOnce: true,
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [ { leftValue: expr('{{ $node["Loop Over 14 Reviews"].context["noItemsLeft"] }}'), operator: { type: 'boolean', operation: 'true', singleValue: true } } ],
        combinator: 'and'
      }
    },
    position: [1680, 520]
  }
});

const waitMinute = node({
  type: 'n8n-nodes-base.wait',
  version: 1.1,
  config: {
    name: 'Wait 1 Minute (Gemini 14/min)',
    parameters: { resume: 'timeInterval', amount: 1, unit: 'minutes' },
    position: [1920, 640]
  },
  output: [{}]
});

const doneNote = node({
  type: 'n8n-nodes-base.noOp',
  version: 1,
  config: { name: 'All Batches Done', position: [1440, 280] },
  output: [{}]
});

const incomingTrigger = trigger({
  type: 'n8n-nodes-base.googleSheetsTrigger',
  version: 1,
  config: {
    name: 'New Row in Incoming Reviews',
    notes: "Read-only source. Separate spreadsheet 'Incoming reviews' (not Cafe-sole). Columns: review_id, review_text, rating, review_date.",
    parameters: {
      pollTimes: { item: [ { mode: 'everyMinute' } ] },
      authentication: 'triggerOAuth2',
      documentId: { __rl: true, mode: 'list', value: 'YOUR_INCOMING_SHEET_ID', cachedResultName: 'Incoming reviews' },
      sheetName: { __rl: true, mode: 'list', value: 'gid=0', cachedResultName: 'Sheet1' },
      event: 'rowAdded',
      options: { valueRender: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'FORMATTED_STRING' }
    },
    credentials: { googleSheetsTriggerOAuth2Api: { id: 'YOUR_CREDENTIAL_ID', name: 'Google Sheets Trigger account' } },
    position: [0, 640]
  },
  output: [{ row_number: 2, review_id: 'IR-001', review_text: 'Found a hair in my soup.', rating: 1, review_date: '29/11/2026 18:30' }]
});

const mapIncoming = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Map Incoming Rows',
    parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode: "// Map rows from the \"Incoming reviews\" spreadsheet (read-only: this workflow never writes to it)\n// to the same shape as Get Mock Reviews: review_id, review_text, rating, posted_at, google_url.\n// - review_date empty or unreadable -> now\n// - review_id empty -> generated, stable per row: IN-<row>-<hash of text|date|rating>\nconst now = DateTime.now().setZone('Europe/Madrid');\n\nfunction parseDate(v) {\n  if (v === undefined || v === null || String(v).trim() === '') return null;\n  if (typeof v === 'number' && Number.isFinite(v)) {\n    // Google Sheets serial date (days since 1899-12-30)\n    return new Date(Math.round((v - 25569) * 86400000)).toISOString();\n  }\n  const s = String(v).trim();\n  const dmy = s.match(/^(\\d{1,2})[\\/.\\-](\\d{1,2})[\\/.\\-](\\d{4})(?:[ T](\\d{1,2}):(\\d{2}))?$/);\n  if (dmy) {\n    const dt = DateTime.fromObject(\n      { year: +dmy[3], month: +dmy[2], day: +dmy[1], hour: +(dmy[4] || 0), minute: +(dmy[5] || 0) },\n      { zone: 'Europe/Madrid' },\n    );\n    if (dt.isValid) return dt.toUTC().toISO();\n  }\n  const iso = DateTime.fromISO(s, { zone: 'Europe/Madrid' });\n  if (iso.isValid) return iso.toUTC().toISO();\n  const ms = Date.parse(s);\n  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;\n}\n\nfunction hash(str) {\n  let h = 0x811c9dc5;\n  for (let i = 0; i < str.length; i++) {\n    h ^= str.charCodeAt(i);\n    h = Math.imul(h, 0x01000193) >>> 0;\n  }\n  return h.toString(16).padStart(8, '0');\n}\n\nconst out = [];\n$input.all().forEach((item, idx) => {\n  const r = item.json;\n  const rawId = String(r.review_id ?? '').trim();\n  const text = String(r.review_text ?? '');\n  if (!rawId && !text.trim()) return; // blank row\n  const date = parseDate(r.review_date);\n  const rating = Number(r.rating);\n  out.push({\n    json: {\n      review_id: rawId || 'IN-' + (r.row_number ?? idx) + '-' + hash(text + '|' + String(r.review_date ?? '') + '|' + String(r.rating ?? '')),\n      review_text: text,\n      rating: Number.isFinite(rating) ? rating : null,\n      posted_at: date || now.toUTC().toISO(),\n      google_url: '',\n      review_id_generated: !rawId,\n      review_date_defaulted: !date,\n    },\n    pairedItem: { item: idx },\n  });\n});\nreturn out;\n" },
    position: [480, 640]
  },
  output: [{ review_id: 'IR-001', review_text: 'Found a hair in my soup.', rating: 1, posted_at: '2026-11-29T17:30:00.000Z', google_url: '', review_id_generated: false, review_date_defaulted: false }]
});

const noteOverview = sticky('## Café Sol Review Radar: Ingest & classify (MVP)\n\nPRD v0.7 · prompt v6 · Gemini 3.5 Flash-Lite, temp 0, 1 call per review.\n\n1. Poll every 30 min, 07:00-21:00 Europe/Madrid\n2. Release held night alerts once the café opens\n3. Fetch -> dedupe -> strip emails/phones -> oldest first, max 280 per run\n4. Loop: 14 reviews -> Process batch sub-workflow -> wait 1 min (skipped after the last batch)\n\n**Safety:** Config.dry_run = true -> nothing is sent.', [], { color: 4, position: [-40, -420], width: 520, height: 340 });

export default workflow('cafe-sol-ingest-v2', 'Café Sol · Review Radar · Ingest & classify')
  .add(scheduleTrigger)
  .to(config)
  .add(manualTrigger)
  .to(config)
  .add(config)
  .to(getHeld.to(releaseHeld))
  .add(releaseHeld)
  .to(markReleased)
  .add(releaseHeld)
  .to(sendHeld)
  .add(config)
  .to(getMock.to(getLog.to(dedupe)))
  .add(incomingTrigger)
  .to(mapIncoming.to(getLog))
  .add(dedupe)
  .to(loop
    .onDone(doneNote)
    .onEachBatch(processBatch.to(lastBatch.onTrue(nextBatch(loop)).onFalse(waitMinute.to(nextBatch(loop))))))
  .add(noteOverview);
