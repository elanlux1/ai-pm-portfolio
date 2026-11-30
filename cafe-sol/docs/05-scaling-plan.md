# Café Sol Review Radar: scaling and simplification plan

**Status:** proposal for review. No workflow changes until approved.
**Date:** 30 Nov 2026
**Scope:** the n8n build (*Ingest & classify*, *Process review batch*, *Error handler*) as of commit `b96eeb4`
**Target:** 50 cafés × ~100 reviews/day = **~5,000 reviews/day (~150,000/month)** from 3 sources (Google Sheet now; Google Business Profile API and TripAdvisor later)
**Fixed constraints (unchanged):** Gemini 3.5 Flash-Lite, temperature 0, prompt v3 word for word, one call per review, no auto-replies, human approval for every customer reply.

> **Correction to the brief:** the current per-run cap is **280 reviews** (20 batches of 14), not 10. The batch size is 14 because the Gemini plan allows about 15 requests per minute. Both numbers are hard-coded today, and both need to become configuration (see C5).

> **Purpose:** this plan improves the **current** workflow. Section 0 lists the changes to make to the existing nodes now. They keep the same three workflows and the same behaviour, and make them simpler, safer and ready to grow. Sections 1–8 explain the reasoning and the longer-term direction. The queue, Postgres and new sources are **only needed if we grow** beyond a few cafés.

## 0. Improvements to the current workflow (do now)

Same three workflows (A *Ingest & classify*, B *Process review batch*, D *Error handler*). No new services. Model, prompt v3 and alert behaviour are unchanged.

| # | Where | Change | Why | Effort |
|---|---|---|---|---|
| I1 | A · *Dedupe* | Look up each review ID with the data table's "row not exists" check, instead of reading the whole log | Runs stay fast as the log grows | S |
| I2 | A · *Map Incoming Rows*, *Dedupe* | Build `review_key = source:cafe:id` (e.g. `sheet:born:IR-001`) | IDs from the sheet and mock table can never collide; ready for a second source | S |
| I3 | New data table `cafe_config` (1 row: Born) | Move `dry_run`, batch size (14), max per run, opening hours, the Mon/Tue rule, chat IDs and email into this table. *Config* reads it | One place to change settings; no IDs or emails in nodes; no repo scrubbing needed | M |
| I4 | B · *Validate*, *Build Alert Messages*; A · *Release Held* | Replace the three copies of the opening-hours and Mon/Tue code with one rule read from `cafe_config` | One rule to change instead of three | S |
| I5 | B · *Send Urgent Alert*, 2 Gmail nodes | Read the chat ID and email from `cafe_config` by recipient name | Personal data out of node parameters | S |
| I6 | B · *Classify*, *Log Classification* | Turn off "simplify" to capture Gemini `usageMetadata`. Log `tokens_in`, `tokens_out`, `latency_ms`, `cost_eur` | Measured cost per review instead of estimates | S |
| I7 | B · *Log Classification* + sheet | Split `model` into `model`, `prompt_version`, `prompt_sha256`, `temperature`, `golden_set_version` | Any change can be re-checked against golden set v1.2 | S |
| I8 | B · *Prepare AI Failure*; A · *Dedupe* | Retry a failed review at most 4 times (after +30 min, +1 h, +2 h, +4 h). Then mark it `dead_letter` and send the "please read" alert with the raw text | No endless retries; a failed urgent review is still seen | S |
| I9 | B · *Build Alert Messages* / *Log Alert Status* | Before sending, check the log has no `sent` status for that review and recipient | No duplicate alert if a run is retried or two runs overlap | S |
| I10 | A · settings | Allow only one run of A at a time; the schedule run skips if the sheet trigger run is busy | The 14/min limit holds even when both triggers fire | S |

**Order:** I1, I2, I7, I6 first (no behaviour change). Then I3–I5 together (one config table). Then I8–I10. Each step re-runs the 10-review smoke test. Around 3–4 days in total.

---

## 1. Current state

```mermaid
flowchart LR
  subgraph A["Ingest & classify (main)"]
    S1[Schedule 30 min] --> CFG[Config: dry_run, 14, 280]
    S2[Sheets trigger: Incoming reviews] --> MAP[Map rows]
    CFG --> MOCK[Mock reviews table]
    CFG --> HELD[Held alerts -> release]
    MOCK --> LOG1[Read WHOLE review log]
    MAP --> LOG1
    LOG1 --> DD[Dedupe + facts + strip PII<br/>cap 280, oldest first]
    DD --> LOOP[Loop 14] --> SUB[Call B] --> W[Wait 1 min] --> LOOP
  end
  subgraph B["Process review batch (one sub-workflow, many jobs)"]
    G[Gemini] --> V[Validate] --> R[Route + opening hours<br/>+ Mon/Tue rule in code]
    R --> T[Telegram: chat ID in node] --> L[Log table + Google Sheet]
    G -. error .-> F[Email: address in node]
  end
  SUB --> B
```

**What works:** a 40/40 golden-set match, batching at 14 per minute, deduplication, the overnight hold, the Telegram→email fallback, the error handler, and a sheet trace log with no customer names.

**What blocks scaling:**

| # | Problem today | Why it breaks at 50 cafés |
|---|---|---|
| P1 | Single café. Chat IDs, email, opening hours and the Mon/Tue rule are hard-coded in 3 Code nodes and 3 send nodes | Adding a café means editing code in 6 places |
| P2 | Dedupe reads the **entire** review log on every run | ~150k rows/month: each run gets slower and eventually times out |
| P3 | Rate limiting lives inside one run (loop and wait). Two triggers can run at the same time | Concurrent runs exceed 14 calls/min, and they can pick up the same review twice |
| P4 | The review ID is whatever the source gives | IDs from different sources and cafés can collide |
| P5 | Sub-workflow B does six jobs | Hard to test, change or reuse. A new source or channel touches everything |
| P6 | The Google Sheet is the human-readable log | Google Sheets caps at 10M cells. At 18 columns and 150k rows/month, it fills in about 3–4 months |
| P7 | No tokens, latency or cost are recorded | We can't prove we're within the €25/café budget, or catch drift |
| P8 | A failed review is retried every 30 min with no upper limit | One broken review retries forever, and nothing alerts after the first email |
| P9 | The model and prompt version are recorded as a combined text field | A prompt change can't be cleanly re-evaluated against golden set v1.2 |
| P10 | The Telegram chat ID and email are stored in node parameters | They're exposed to anyone with editor access, and need scrubbing before every export |

---

## 2. Proposed state

```mermaid
flowchart LR
  subgraph SRC["1. Source adapters (one per source)"]
    A1[Sheet adapter]
    A2[GBP API adapter]
    A3[TripAdvisor adapter]
  end
  SRC -->|canonical review| CLEAN["2. Clean<br/>dedupe by key, facts, strip PII"]
  CLEAN -->|INSERT pending| Q[(review_queue)]
  WORKER["Queue worker<br/>every minute, takes up to the RPM budget"] --> Q
  WORKER --> CLS["3. Classify<br/>Gemini + validate<br/>prompt/model from config"]
  CLS --> RT["4. Route<br/>per-café rules from cafe_config"]
  RT --> NT["5. Notify<br/>Telegram → email fallback<br/>idempotent on alert_key"]
  CLS --> LG["6. Log<br/>review_log + metrics"]
  NT --> LG
  CLS -. after N tries .-> DLQ[(dead_letter)]
  CFG[(cafe_config)] -.-> RT
  CFG -.-> NT
  PV[(prompt_versions)] -.-> CLS
  LG --> DB[(Postgres: review_log,<br/>alerts, metrics)]
  DB -.-> RPT[Sheet / dashboard<br/>read-only views]
```

**Principles**
1. **One job per sub-workflow.** Each one takes and returns a documented schema.
2. **Ingest and processing are decoupled by a queue.** Sources write to the queue as fast as they like. A single worker drains it at the rate Gemini allows.
3. **Configuration, not code.** Adding a café is one new row. Adding a source is one new adapter.
4. **Every review and every alert has a unique key.** Retries are always safe.

### 2.1 Canonical review (the adapter contract)

Each adapter's only job is to output this shape. Nothing downstream knows which source a review came from.

| Field | Example | Notes |
|---|---|---|
| `review_key` | `gbp:born:AbC123` | `source:cafe_id:source_review_id`. Unique, and used as the idempotency key |
| `source` | `sheet` / `gbp` / `tripadvisor` | |
| `cafe_id` | `born` | Must exist in `cafe_config` |
| `source_review_id` | `AbC123` | Generated if missing (the current sheet rule) |
| `review_text` | … | Raw. PII is stripped in the Clean step |
| `rating` | 1–5 or null | |
| `posted_at` | ISO UTC | Defaults to the ingest time if missing, with a flag set |
| `review_url` | … | For Laura's future "open on Google" link |

### 2.2 `cafe_config` (one row per café)

`cafe_id, name, active, timezone, opening_hours (JSON per weekday), manager_chat_ref, owner_chat_ref, owner_email_ref, alert_rules (JSON: which weekdays add the owner), languages, sources (JSON: sheet ID / GBP location ID / TripAdvisor ID), prompt_version, dry_run`

The `*_ref` fields hold references to the secret store, not the raw values (see C13).

---

## 3. Changes

Effort: S = under 1 day, M = 1–3 days, L = more than 3 days. Risk is the risk of breaking what works today.

| # | Change | Problem solved | Effort | Risk | Needed |
|---|---|---|---|---|---|
| C1 | **Canonical review schema plus `review_key`** (`source:cafe:id`) | P4, needed for every adapter | S | Low | **Now** |
| C2 | **Dedupe by key lookup**, not a full-table read. Use the data table "row not exists" check now, and a unique constraint in Postgres later | P2 | S | Low | **Now** |
| C3 | **`cafe_config` data table.** Move chat IDs, email, opening hours, Mon/Tue rule, timezone and dry run out of the Code and send nodes. One shared `isOpen(cafe, time)` helper instead of three copies | P1, P10 | M | Medium (touches routing) | **Now** (before café 2) |
| C4 | **Version fields on every log row:** `prompt_version`, `prompt_sha256`, `model`, `temperature`, `golden_set_version` as separate columns. The prompt text lives in a `prompt_versions` table and the repo, chosen per café via config | P9 | S | Low | **Now** |
| C5 | **Rate limit as config:** `gemini_rpm` (14 today) and `max_per_run` read from config. The limit is per Gemini key, not per run | P3 (partly) | S | Low | **Now** |
| C6 | **Record tokens, latency and cost per review.** Turn off the Gemini node's "simplify" option to get `usageMetadata`. Log `tokens_in`, `tokens_out`, `latency_ms` per step, `cost_eur`, `retries` and `outcome` | P7 | S | Low | **Now** |
| C7 | **Split into single-job sub-workflows:** Adapter(s) → Clean → Classify → Route → Notify → Log | P5 | M | Medium (re-wiring; needs a full regression run) | At 5 cafés |
| C8 | **Queue and a single worker.** Clean writes `pending` rows to `review_queue`. A worker runs every minute, claims up to `gemini_rpm` rows (`pending → processing`, with a lease timestamp), classifies them and marks them `done`. Only one worker runs at a time (n8n concurrency limit of 1, or a lock row). This replaces the per-run cap and the wait/loop | P3 | M | Medium | At 5 cafés |
| C9 | **Retries with backoff and a dead-letter table.** Attempts at +1, +5, +30 and +120 min. After 4 attempts the review moves to `dead_letter`. An urgent-looking dead letter (keywords or rating ≤ 2) still sends a "please read" alert with the raw text, so no serious review is lost | P8 | M | Low | At 5 cafés |
| C10 | **Idempotent alerts.** An `alerts` table with a unique `alert_key = review_key + recipient + kind`. Insert first, then send, then mark sent. A retry never double-sends | Duplicate alerts on retry or overlap | S | Low | At 5 cafés |
| C11 | **Move the log to Postgres** (managed: Supabase, Neon or similar). The Google Sheet becomes a read-only weekly export or per-café view, no longer written to per review | P6, P2 | M | Medium (migration) | At 5 cafés (the sheet has ~3 months of room at 50 cafés, about 2.5 years at 5) |
| C12 | **Source adapters:** GBP API (needs owner approval, a PRD blocker), then TripAdvisor (no general owner-reviews API, see open questions). Each one only outputs the canonical schema | New sources | M each | Low (isolated) | GBP at 5 cafés, TripAdvisor at 50 |
| C13 | **Secrets out of nodes.** Chat IDs, emails and sheet IDs move to `cafe_config` (or n8n Variables or an external secret store on paid or self-hosted plans). Node parameters only reference them. The repo export then needs no scrubbing | P10, Security | S | Low | **Now** |
| C14 | **PII retention.** Review text is kept only in the queue and the alert. Purge `review_text` 30 days after `done`. The log keeps labels only. Document the Gemini data-processing terms (paid tier, no training on prompts) | GDPR | S | Low | At 5 cafés |
| C15 | **Observability dashboard.** Daily and weekly views of reviews in, urgent rate, p50/p95 time from posting to alert, queue depth, dead-letter count, tokens, € per café, golden-set drift check | P7 | M | Low | At 50 cafés |
| C16 | **Higher Gemini throughput.** Request a paid-tier quota (RPM and RPD) for the same model. No model change, so the evals stay valid | Volume (see §5) | S | Low | At 50 cafés |
| C17 | **Prompt change workflow.** A new prompt version runs the golden set v1.2 eval in Braintrust, then shadow-runs on 1 café (logged, not alerted), then switches per café in `cafe_config` | Safe prompt changes | M | Low | At 5 cafés |

---

## 4. Phased rollout

### Phase 1: Foundations (now, still 1 café) · about 1 week
**C1, C2, C3, C4, C5, C6, C13**

- **Outcome:** same behaviour, but configuration-driven, versioned and measurable. Adding café #2 is one row.
- **Exit criteria:**
  - golden-set smoke test still 40/40;
  - no hard-coded IDs or emails in any node;
  - tokens and cost on every log row;
  - dedupe time doesn't grow with log size.

### Phase 2: Modular and reliable (before café 5) · about 2–3 weeks
**C7, C8, C9, C10, C11, C14, C17**, plus the GBP adapter (C12) once owner approval exists

- **Outcome:** a queue-based pipeline with single-job sub-workflows, no duplicate alerts, dead-letter handling, a Postgres log, a retention policy, and a safe way to change prompts.
- **Exit criteria:**
  - a load test of 1,000 queued reviews drains at the configured RPM with 0 duplicate alerts;
  - a forced Gemini outage leads to retries, then dead letters, then a "please read" alert;
  - a forced Telegram outage leads to the email fallback.

### Phase 3: Scale (towards 50 cafés) · about 2 weeks plus onboarding
**C15, C16**, plus the TripAdvisor adapter (C12) if an approved route exists

- **Outcome:** paid Gemini quota, a dashboard, and per-café cost reporting.
- **Exit criteria:**
  - p95 time from posting to alert under 1 hour during opening hours;
  - queue empty by 23:00 every day;
  - cost per café confirmed under €25.

---

## 5. Volume, rate limits and cost at 50 cafés

### 5.1 Throughput

| | Value |
|---|---|
| Reviews/day | ~5,000 (peaks around lunch and weekends) |
| At 14 calls/min (today's limit) | 5,000 ÷ 14 ≈ **357 min ≈ 6 h** of continuous Gemini time per day |
| At peak (assume 30% of a day's reviews arrive in 3 hours) | ~1,500 in 3 h = ~8/min average. Bursts above 14/min wait in the queue |
| Verdict | 14 RPM is **just enough on average but leaves no headroom**. Urgent alerts would be delayed behind routine reviews at peak. Request higher RPM and RPD (C16) before 50 cafés. **Verify the daily request limit (RPD) of the current plan**: 5,000/day may exceed a free-tier RPD |

Telegram limits (about 1 message/s per chat, 30/s overall) and Gmail fallback limits are not a constraint at this volume.

### 5.2 Monthly cost estimate (≈150,000 reviews/month)

**These are assumptions. Check them against current price lists before committing.**

| Item | Basis | Estimate / month |
|---|---|---|
| Gemini 3.5 Flash-Lite | ~620 input tokens (prompt v3 ≈ 550 + review ≈ 70) and ~80 output tokens per call → ~93M in, ~12M out. At Flash-Lite-class prices of about €0.10/M in and €0.40/M out | **≈ €15** (≈ €0.30 per café) |
| n8n | Executions: about 1,440 worker runs/day plus adapter polls plus sub-workflow calls. A cloud plan at this volume, or self-hosted on a VPS | **€25–€700** depending on plan. Self-hosting ≈ €20–60 |
| Postgres (managed) | Under 1 GB/year of labels and metrics | **€0–25** |
| Telegram, Gmail, Sheets | Free tiers | €0 |
| **Total** | | **≈ €40–€750 / month** → **€0.80–€15 per café** |
| **Budget** | €25 × 50 cafés | **€1,250 / month** |

**Conclusion:** the AI cost is negligible. Hosting choice is the swing factor, and every option fits the budget. The budget isn't the risk; **Gemini quota (RPD/RPM) and n8n execution limits are.** C6 replaces these estimates with measured cost per café after a month of Phase 1.

---

## 6. Security and PII

| Area | Today | Proposed |
|---|---|---|
| API keys and OAuth | n8n credentials ✅ | No change |
| Chat IDs, emails, sheet IDs | Hard-coded in nodes, scrubbed by script before export | In `cafe_config` (or n8n Variables or a secret store). Nodes hold references only (C13) |
| PII sent to Gemini | Emails and phones stripped ✅. Review text only | No change. Add "Gemini paid tier: no training on data" to the DPA checklist |
| Review text stored | In the mock table and Laura's alerts | Queue only, purged 30 days after `done` (C14) |
| Staff names | Not in the log ✅. They can appear in alert text and summaries (private chat only) | No change. Never in team channels or reports (PRD rule 5) |
| Who can see what | One n8n account | Owners see only their café's rows in reports. Operator access only to n8n and the DB |

---

## 7. Trade-offs and what we deliberately won't build yet

| Not building | Why |
|---|---|
| A second or fallback model | Breaks eval validity (PRD decision). We'll use retries and a dead-letter queue, then a "please read" alert |
| Packing several reviews into one Gemini call | Would change prompt v3 and invalidate the evals. Cheaper, but not worth the quality risk |
| A real queue service (SQS, Redis, RabbitMQ) | A Postgres table with status and lease is enough at around 5k/day and keeps everything in n8n plus one DB |
| Our own web UI or admin panel | `cafe_config` is edited as a table. Not needed until non-operators onboard cafés |
| Per-café prompt tuning | One prompt version for all cafés until evals show a language or café-specific gap |
| Priority queue (urgent first) | We don't know a review is urgent until after it's classified. With higher RPM (C16) the queue stays short. Reconsider only if p95 time-to-alert slips |
| Streaming or webhooks from sources | Polling every 1–5 min meets the "same day" goal at much lower complexity |
| Kubernetes or multi-region | Single n8n instance plus a managed DB is enough for 50 cafés |
| Auto-replies | Out of scope by design (PRD rule 1) |

**Accepted costs of this plan:** more moving parts (queue and DB) to operate; a migration step for the log in Phase 2; and a short dual-write period while the Google Sheet is still being written.

---

## 8. Open questions for you

1. **Gemini quota:** which plan and tier will the production key be on? I need the real RPM and RPD to size the worker; 5,000/day may exceed the current daily limit.
2. **Hosting:** n8n Cloud (which plan?) or self-hosted? This drives most of the cost and also decides whether n8n Variables and external secrets are available for C13.
3. **Log store:** OK to add a managed Postgres in Phase 2? Or must everything stay inside n8n data tables? Those also have a size limit, to be checked.
4. **Google Sheet log:** keep it as a weekly per-café export for owners, or retire it once Postgres exists?
5. **TripAdvisor:** there's no general API for owners to read their reviews. Is there a partner or data agreement, or is this a manual CSV upload through the Sheet adapter?
6. **Organisation model:** at 50 cafés, is it still one Laura and one Jordi per café, or a regional manager layer? This changes the `alert_rules` schema.
7. **Languages:** do the 50 cafés stay within es/ca/en/fr? Prompt v3 maps everything else to `other` with `needs_check`.
8. **Retention:** is 30 days for raw review text acceptable for GDPR and for Laura's reply window (14 days)?
9. **Golden set:** is v1.2 the gate for every prompt change, or will you add café- or language-specific cases as we onboard?
10. **Rollout order:** go straight to Phase 1 now, or keep the pilot unchanged for its full month and start Phase 1 after the go/no-go?
