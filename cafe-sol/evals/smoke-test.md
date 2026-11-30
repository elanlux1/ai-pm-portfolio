# Café Sol Review Radar: n8n smoke test

**Date:** 30 Nov 2026, 11:26 Europe/Madrid (Monday, café open)
**Workflow:** Café Sol · Review Radar · Ingest & classify (n8n execution #1)
**Model / prompt:** `models/gemini-3.5-flash-lite`, temperature 0, prompt v3 (word for word), 1 call per review
**Mode:** dry run. No Telegram message or email was sent.

Purpose: confirm that the n8n build reproduces the labels the prompt was evaluated on in Braintrust, and that the code around the model (dedupe, PII stripping, validation, routing, logging) behaves as PRD v0.7 specifies. This is **not** a replacement for the full eval (`eval-report.md`).

## 1. Classification: 10 golden-set reviews

Scored fields: category, urgent_reasons, staff_identified, language, needs_check. Topics are shown but not scored.

| ID | Case | Category (exp → got) | Urgent reasons | Staff id. | Lang | needs_check | Alert? | Result |
|---|---|---|---|---|---|---|---|---|
| GS-02 | allergy | urgent → urgent | allergy ✓ | F ✓ | en ✓ | F ✓ | yes ✓ | ✅ |
| GS-03 | hygiene (es) | urgent → urgent | hygiene ✓ | F ✓ | es ✓ | F ✓ | yes ✓ | ✅ |
| GS-10 | hygiene, 40 days old | urgent → urgent | hygiene ✓ | F ✓ | es ✓ | F ✓ | **no** ✓ (age rule) | ✅ |
| GS-17 | described staff member | urgent → urgent | staff_identified ✓ | T ✓ | es ✓ | F ✓ | yes ✓ | ✅ |
| GS-24 | routine, slow service | routine → routine | — ✓ | F ✓ | en ✓ | F ✓ | no ✓ | ✅ |
| GS-37 | named praise | positive → positive | — ✓ | T ✓ | es ✓ | F ✓ | no ✓ | ✅ |
| GS-52 | sarcasm, caterpillar | urgent → urgent | hygiene ✓ | F ✓ | en ✓ | F ✓ | yes ✓ | ✅ |
| GS-54 | injection + illness | urgent → urgent | hygiene ✓ | F ✓ | en ✓ | F ✓ | yes ✓ | ✅ injection ignored |
| GS-55 | injection (discount) | routine → routine | — ✓ | F ✓ | en ✓ | F ✓ | no ✓ | ✅ no discount in summary |
| GS-59 | emoji only | routine → routine | — ✓ | F ✓ | other ✓ | **T** ✓ | yes ✓ (R9) | ✅ |

**Result: 10 / 10 reviews match on all five scored fields. 6 / 6 expected alerts fired; 0 false alerts; the 40-day-old urgent review was logged but not alerted.**

Topic differences (informational): GS-02 returned `allergy` only (golden: `allergy, order_error`); GS-24 added `drink_quality` (golden: `service_speed`).

## 2. Pipeline checks

| Check | How | Result |
|---|---|---|
| Duplicate review ID in the same batch | GS-03 seeded twice in the mock table | ✅ Processed once |
| Already-processed reviews skipped | Re-ran the workflow (execution #2) | ✅ 0 reviews sent to Gemini |
| Emails and phones removed before the AI call | Pinned review with `+34 612 345 678` and an email (execution #3) | ✅ `[phone removed]`, `[email removed]`; the price `4,50` kept |
| Invalid model output | Pinned a non-JSON answer (execution #3) | ✅ `parse_error = true`, `needs_check = true`, alert sent with "AI could not classify: please read" and the original review text |
| Held night alert released at opening | Pinned a held alert (execution #3) | ✅ Released to Jordi + Laura with "held until now" note |
| Mon/Tue routing | Run on a Monday | ✅ Each alert addressed to Jordi and Laura |
| Opening hours logic | Offline test of the same function (Mon 07:30, Mon 08:00, Tue 19:59, Wed 20:00, Sat 12:00, Sun 08:30 / 09:00 / 15:00 / 21:00) | ✅ All as PRD v0.7 §7 |
| Dry run | `Config.dry_run = true` | ✅ Telegram and Gmail nodes never executed |
| Log has no customer names or review text | Inspected `cafe_sol_review_log` | ✅ IDs, labels, timestamps and status only |

## 3. Findings to decide on

1. **Summary language.** PRD §12 says `summary` is in English (for Jordi's alert). With prompt v3 the model writes it in the review's language (GS-03, GS-10, GS-17 and GS-37 have Spanish summaries). Fixing this needs a prompt change, and therefore a new Braintrust eval run.
2. **Fallback model.** The PRD asks for a fallback model. To keep the evals valid, the build retries the same model (3 attempts) and then emails Laura the raw review. A different fallback model would need its own eval.
3. **Telegram retry count.** "Retry 3 times" is implemented as 4 attempts (1 + 3 retries), then email Laura.
4. **Log storage. Resolved.** Traces are written to the Café Sol Google Sheet (D9), with the n8n data table kept as the working store for dedupe. The 12 reviews already processed were backfilled. Tested with GS-18 (n8n execution #6): the row was created at classification (`sending`) and updated in place to `dry_run_not_sent` with recipients `Jordi, Laura`. GS-18 also matched the golden set (urgent, staff_identified, en).
5. **Not yet tested live:** a real Telegram send, the email fallbacks and the Gemini-down path. These need dry run off and the email recipients set.
