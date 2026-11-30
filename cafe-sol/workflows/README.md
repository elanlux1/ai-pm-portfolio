# Café Sol Review Radar: n8n workflows (MVP)

Built to PRD v0.7 (`../docs/01-opportunity.md`) with prompt v3 (`../prompts/prompt.md`, copied word for word into the Gemini node's system message).

| File | n8n workflow | Status |
|---|---|---|
| `a-ingest-classify.workflow.ts` | Café Sol · Review Radar · Ingest & classify | Built, smoke-tested, **dry run on** (nothing is sent) |
| `d-error-handler.workflow.ts` | Café Sol · Review Radar · Error handler | Built, not published (needs operator email) |
| `code-nodes/*.js` | Readable copies of the Code nodes inside workflow A | — |

The `.workflow.ts` files are n8n Workflow SDK source, the version-controlled definition of each workflow. To get an importable `.json`, open the workflow in n8n and use **Download**.

## A. Ingest & classify

```
Schedule (every 30 min, 07:00–21:00 Europe/Madrid) ─┐
Manual test run ────────────────────────────────────┴─> Config (dry_run, chat IDs)
   ├─> Get held alerts -> release if café is open -> Dry run? / Telegram
   └─> Get mock reviews -> Get review log -> Dedupe + age + strip email/phone
         -> Gemini 3.5 Flash-Lite (temp 0, prompt v3, 1 call/review, 3 attempts)
              ├─ ok  -> Validate JSON (invalid = needs_check = urgent)
              │          ├─> Log classification (data table, no names, no review text)
              │          └─> Urgent or needs_check, and ≤ 14 days?
              │                 └─ yes -> Café open now?
              │                      ├─ yes -> one message per recipient
              │                      │         (Mon/Tue: Jordi + Laura, else Jordi)
              │                      │         -> Dry run? -> log only
              │                      │                    -> Telegram (4 attempts) -> else email Laura
              │                      └─ no  -> hold until opening
              └─ error -> log ai_failed (retried next poll) + email Laura raw review once
```

Opening hours: Mon–Sat 08:00–20:00, Sun 09:00–15:00. Night alerts are held and released on the first poll after opening.

## n8n resources

| Resource | Purpose |
|---|---|
| Data table `cafe_sol_mock_reviews` | Mock Google review source (golden-set reviews). Swap this one node for the Google Business Profile API later |
| Data table `cafe_sol_review_log` | Log per review: ID, category, reasons, topics, flags, timestamps, alert status. **No customer names or review text** (D9) |
| Data table `cafe_sol_held_alerts` | Alerts waiting for opening time |
| Credentials | Google Gemini (own API key), Telegram bot, Gmail |

## Going live checklist

1. Set the two Gmail recipient fields ("Laura's email address") in workflow A and the operator email in workflow D.
2. Publish workflow D, then set it as workflow A's error workflow (Settings → Error workflow).
3. Set `Config.dry_run` to `false` in workflow A.
4. Publish workflow A so the schedule starts.

## Not in this MVP

B ("✅ On it" button, 4 h reminder, 6 h escalation), C (weekly summaries, Thu 13:00 Jordi / Sun evening Laura), draft replies (separate AI call with its own eval), Google Business Profile API source, Google Sheet log (D9; uses an n8n data table for now).
