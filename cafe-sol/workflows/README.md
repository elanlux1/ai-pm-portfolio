# Café Sol Review Radar: n8n workflows (MVP)

Built to PRD v0.7 (`../docs/01-PRD.0.4.md`) with prompt v6 (`../evals/prompt-v6.md`, copied word for word into the Gemini node's system message; tested in `../evals/eval-report.md` §10). Model: Gemini 3.5 Flash-Lite, temperature 0, one call per review.

| File | n8n workflow | Status |
|---|---|---|
| `a-ingest-classify.workflow.ts` | Café Sol · Review Radar · Ingest & classify | Live (published, dry run off) |
| `b-process-batch.workflow.ts` | Café Sol · Review Radar · Process review batch (sub-workflow) | Live (published) |
| `d-error-handler.workflow.ts` | Café Sol · Review Radar · Error handler | Live (published, linked to A and B) |
| `code-nodes/*.js` | Readable copies of the Code nodes | — |

The `.workflow.ts` files are n8n Workflow SDK source. To get an importable `.json`, open the workflow in n8n and use **Download**.

## Before importing: replace the placeholders

Personal data and account-specific IDs are scrubbed from this public repo. Replace these with your own:

| Placeholder | What it is | Where |
|---|---|---|
| `YOUR_CHAT_ID` | Telegram chat ID for Jordi and for Laura | B: *Send Urgent Alert (Telegram)* |
| `YOUR_EMAIL` | Fallback email recipient (Laura) and operator | B: two Gmail nodes · D: *Email Operator* |
| `YOUR_SHEET_ID` | Google Sheet used as the trace log | B: *Trace to Google Sheet* |
| `YOUR_TABLE_ID` | n8n data table IDs (mock reviews, review log, held alerts) | A, B |
| `YOUR_CREDENTIAL_ID` | n8n credential IDs (Gemini, Telegram, Gmail, Sheets) | A, B, D |
| `YOUR_SUBWORKFLOW_ID` | ID of workflow B once imported | A: both *Execute Sub-workflow* nodes |
| `YOUR_INCOMING_SHEET_ID` | The separate, read-only "Incoming reviews" spreadsheet | A: *New Row in Incoming Reviews* (also pick the tab) |

Chat IDs are never put on items, logs or the sheet. Only the Telegram node holds them.

## A. Ingest & classify (main)

```
Schedule (every 30 min, 07:00–21:00 Europe/Madrid) ─┐
Manual test run ────────────────────────────────────┴─> Config (dry_run, batch_size 14, max_per_run 280)
   ├─> Get held alerts -> release if café is open -> B (kind = send)
   └─> Get mock reviews ─────────────────────────┐
Sheets trigger: row added in "Incoming reviews"   │
(polls every minute, read-only)                  │
   └─> Map incoming rows ────────────────────────┴─> Get review log -> Dedupe + age + strip email/phone
         -> oldest first, cap 280 per run (rest waits for the next poll), number batches
         -> Loop over 14 reviews
              -> B (kind = review), waits until the batch is fully processed
              -> Last batch? yes -> done
                             no  -> Wait 1 minute -> next 14
```

**Incoming reviews sheet:** a separate spreadsheet with columns `review_id, review_text, rating, review_date`. The Google Sheets Trigger (event *Row added*, polled every minute) only reads it; nothing in these workflows writes to it. *Map Incoming Rows* turns each row into the same shape as *Get Mock Reviews*: an empty `review_date` (or one it cannot read) becomes now, an empty `review_id` becomes a stable `IN-<row>-<hash>`, and blank rows are skipped. Dedupe then skips anything already in the log, so a re-sent row is never processed twice. The trigger path does not run *Config*; Dedupe reads Config's parameters directly, so `dry_run` stays a single switch. Traces still go to the Cafe-sole sheet.

**Why batches of 14:** the Gemini plan allows about 15 requests per minute and every review is its own call (prompt v6), so at most 14 reviews go to Gemini per minute. Each batch is logged and alerted before the next starts, so an urgent review in batch 1 is not held up by the backlog. A normal poll has 0–2 new reviews and never waits; batching matters for the 90-day first run and for catching up after an outage. The 280 cap (20 batches, about 20 minutes) keeps a run shorter than the 30-minute poll interval, so two runs never pick up the same reviews.

## B. Process review batch (sub-workflow)

```
When called -> Review or held message?
  review -> Gemini 3.5 Flash-Lite (3 attempts) -> Validate JSON (invalid = needs_check = urgent;
              routine + hygiene/allergy topic = needs_check, flag urgent_topic_not_urgent;
              positive + hygiene/allergy topic = flag urgent_topic_positive only)
              ├─> Log classification -> trace to Google Sheet
              └─> Urgent or needs_check, and ≤ 14 days?
                    └─ yes -> Café open now?
                         ├─ yes -> one message per recipient (Mon/Tue: Jordi + Laura, else Jordi)
                         └─ no  -> hold until opening
           error -> log ai_failed (retried next poll) + email Laura the raw review once
  send   -> Dry run? -> log only
                      -> Telegram (4 attempts) -> else email Laura
            -> Log alert status -> trace to Google Sheet
```

Opening hours: Mon–Sat 08:00–20:00, Sun 09:00–15:00.

## n8n resources

| Resource | Purpose |
|---|---|
| Data table `cafe_sol_mock_reviews` | Mock Google review source (golden-set reviews). Swap the *Get Mock Reviews* node for the Google Business Profile API later |
| Data table `cafe_sol_review_log` | Working log used for dedupe: ID, batch_no, labels, flags (incl. consistency_flag), timestamps, alert status. No customer names or review text |
| Data table `cafe_sol_held_alerts` | Alerts waiting for opening time |
| Google Sheet (first tab) | The human-readable trace log (D9): 19 columns incl. `batch_no` and `consistency_flag`, one row per review, updated in place |
| Spreadsheet "Incoming reviews" | Read-only review source for the Sheets trigger |
| Credentials | Google Gemini, Telegram bot, Gmail, Google Sheets, Google Sheets Trigger (separate credential type) |

## Not in this MVP

B ("✅ On it" button, 4 h reminder, 6 h escalation), C (weekly summaries, Thu 13:00 Jordi / Sun evening Laura), draft replies (separate AI call with its own eval), Google Business Profile API source.
