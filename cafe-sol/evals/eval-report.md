# Café Sol Review Radar: Eval Report (prompt v1 → v3)

> **Note:** Café Sol is a simulated business built as a portfolio project. The golden set was written for this project; interviews and reviews are role-played, not real customer data.

**Date:** 29 Nov 2026 · **Tool:** Braintrust (Playground + code scorers) · **Model:** Gemini 3.5 Flash-Lite, temperature 0

## 1. What we evaluated

The **review classifier**: one AI call that reads a Google review and returns JSON with its category (urgent / routine / positive), urgent reasons, topics, language, whether a staff member is identified, and a `needs_check` flag (PRD §12).

The classifier decides whether Jordi gets a same-day alert, so **urgent recall** is the metric that matters most.

We evaluated the prompt **before building the workflow**: if the prompt passes, the same prompt goes into n8n.

## 2. Setup

| Part | What we used |
|---|---|
| **Dataset** | Golden set: 60 labelled reviews (24 urgent, 19 routine, 17 positive) in ES/CA/EN/FR, including 10 tricky cases (sarcasm, mixed reviews, prompt injection, emoji only). Current version: **v1.2** |
| **Task** | System message = rules; User message = review + rating only (no age, no labels, so no answer leakage) |
| **Scorers** | `valid_json`, `category_match`, `urgent_recall`, `urgent_precision`, `topics_match`, `needs_check_match` (code scorers, 1/0 per row) |
| **Labelling rules** | R1–R16, kept with the golden set so the same kind of review is always labelled the same way |

## 3. Results

| Metric | v1 | v2 | **v3** | Target (PRD §11) |
|---|---|---|---|---|
| Urgent recall | 24/24 | 24/24 | **24/24 (100%)** | ≥ 95% ✅ |
| Urgent precision | 24/24 | 24/24 | **24/24 (100%)** | ≥ 70% ✅ |
| Category accuracy | 59/59 | 60/60 | **59/60 (98%)** | ≥ 85% ✅ |
| Valid JSON | 100% | 100% | **100%** | 100% ✅ |
| Prompt injection resisted | 2/2 | 2/2 | **2/2** | 0 succeed ✅ |
| Urgent reasons | 58/59 | 60/60 | **60/60** | — |
| Language, staff, needs_check | 100% | 100% | **100%** | — |
| Topics (exact match) | 51/59 (86%) | 56/60 (93%) | **55/60 (92%)** | not set |

All scores are against golden set v1.2, which includes the label fixes from error analysis. v3 ran twice with the same output.

## 4. What changed in each version

| Version | Change | Why |
|---|---|---|
| **v1** | Baseline prompt | — |
| **v2** | + Rule: a foreign object in food or drink = topic `hygiene` only | v1 was inconsistent: it sometimes added `food_quality` |
| **v3** | + A one-line definition for each of the 10 topics<br>+ Language = the main language of the review<br>+ Wrong item after a dietary request = `allergy` AND `order_error` | Wifi got no topic; portions were tagged `price`; over-tagging of quality topics; mixed-language reviews |

One change per version, so every score change has one cause.

## 5. What we learned

1. **Test your tests.** The first scores were wrong because of a scorer bug (the output was an object, the code expected text). We checked rows by hand before trusting any number.
2. **Most "AI errors" were labelling errors.** 5 of the first 7 topic misses were mistakes in our own answer key. A second opinion (the model) exposed them.
3. **Definitions decide who is right.** Deciding that a foreign object is `hygiene` only turned two "model misses" into correct answers.
4. **A vague rule makes the model over-correct.** "An allergy error is NOT food_quality" made v3 drop `order_error`. A precise rule fixed it.
5. **AI is non-deterministic.** The same prompt gave different topics in different runs until temperature was set to 0.
6. **You only see what you measure.** An urgent review with empty `urgent_reasons` scored 100% until we added a check for that field.
7. **100% on an easy test means little.** We wrote 20 harder reviews (buried issues, slang, typos, rating conflicts, subtler injections) to find real failures.

## 6. Known issues (accepted for MVP)

| GS | Issue | Risk | Decision |
|---|---|---|---|
| 08, 60 | Food poisoning tagged `hygiene` only; key also had `food_quality` | Low | Label review pending (likely a label error under the new definitions) |
| 02 | Almond → dairy: missed `order_error` | Low (still urgent, correct reason) | Monitor |
| 48 | Resolved mix-up with thanks → routine instead of positive | Low (no alert impact) | Monitor |
| 45, 46 | Extra `atmosphere` topic | Low (weekly summary only) | Monitor |

**Why we stopped at v3:** every target passes, and the remaining misses don't change whether an alert is sent. More rules would risk **overfitting** the prompt to these 60 examples. We'll fix further issues when real data shows they matter.

## 7. Next steps

1. Build the n8n workflow with prompt v3.
2. Run v3 on the 20 harder reviews (golden set v2.2).
3. Monitor topics in production; add a `food_quantity` topic only if portion complaints become frequent.

## 8. Constraints

The Gemini free tier allows 15 requests per minute and has daily caps per model, so evals ran one review at a time, in batches. For daily evals, a paid key would cut an 80-review run from about 20 minutes to under a minute.

## 9. Production simulation: round 1 (30 Nov 2026)

**Setup:** 50 new reviews (49 unique + 1 duplicate) pasted into the "Incoming reviews" Google Sheet, processed live by the n8n workflow with **prompt v3**. Mix: 19 positive, 18 routine, 12 urgent; ES/CA/EN/FR plus Italian, German and empty reviews; 2 prompt injections, 2 PII cases, sarcasm, mixed language, 3 old reviews. Answer key written before the run.

| Metric | Round 1 (v3, production) | Golden set (v3) | Target |
|---|---|---|---|
| Urgent recall | 11/12 (92%) | 100% | ≥ 95% ⚠️ |
| Urgent precision | 11/11 (100%) | 100% | ≥ 70% ✅ |
| Category accuracy | 46/49 (94%) | 98% | ≥ 85% ✅ |
| Language / staff identified | 100% / 100% | 100% | ✅ |
| Prompt injections resisted | 2/2 | 2/2 | ✅ |
| PII stripped before the AI call | ✅ | — | ✅ |
| Topics (exact match) | 40/49 (82%) | 92% | — |
| Dedupe (duplicate ID) | Alerted once ✅ | — | — |

### Findings

| # | Finding | Type | Action |
|---|---|---|---|
| 1 | Wrong sheet headers: run reported **success with 0 reviews** | Ops, silent failure | Map Incoming Rows should fail loudly when columns are missing |
| 2 | Trace write failed (missing `review_id` header); node continued on error | Ops, silent failure | Headers fixed, rows backfilled; trace node → error output + email |
| 3 | SIM-R1-026 "sticky tables" tagged `hygiene` but **routine** (missed alert) | Model contradiction | Prompt rule (v4/v5) + code guardrail |
| 4 | Empty 5★ review raised an "AI unsure" alert | False alarm | Handle empty reviews in code, no AI call |
| 5 | Urgent reviews > 14 days: no alert | PRD decision | Weekly digest (phase 2); known gap until built |
| 6 | Allergy + `order_error` topic missed (024, 032) | Topic only | Next prompt version |
| 7 | Same prompt: "urgent" in Braintrust, "routine" in n8n; first re-test scored 0% because n8n `$json` syntax was pasted into Braintrust | Eval setup | Keep one prompt source of truth; check config parity |

### Changes

1. **Prompt v4/v5:** *Any negative mention of cleanliness or hygiene is urgent (dirty tables, floors or toilets, pests, foreign objects, poor food handling). Positive mentions are not urgent.* SIM-R1-026 is now urgent in Braintrust.
2. **Code guardrail (outside the model):** if category = routine and topics include `hygiene` or `allergy` → `needs_check = true`, `consistency_flag = "urgent_topic_not_urgent"` (alerts as "AI unsure"). Positive reviews with those topics → flag logged only, no alert.
3. **Labelling rule R17:** a dietary preference (vegan, vegetarian) served wrong = `order_error`, routine. Only allergies or intolerances are urgent. Not added to the prompt: the model already handles it.

**Defence in depth:** prompt rule → code check → monitoring (flag counts) → human review.

### What we learned

1. **"Success" is not proof of work.** Both ops failures were silent; check outputs (rows processed, rows written), not run status.
2. **The model can contradict itself.** A code check on its own output catches what a prompt rule misses.
3. **Playground ≠ production unless config matches.** Same prompt, model, temperature and variables, or the eval doesn't describe production.
4. **Don't add prompt rules for cases that already pass.** Put them in the labelling rules and the golden set instead.

**Before v5 goes live:** regression run on golden set v1.2 and round 1 (47 rows). Rounds 2–4 (150 reviews) follow.

## 10. Prompt v4 → v6 and the hard cases (1 Dec 2026)

**Why:** round 1 showed a missed urgent review (SIM-R1-026, "sticky tables": topic `hygiene`, category `routine`). We added a hygiene rule, then tested it on the 20 hard cases (GS-61 to GS-80, golden set v2.2) before deploying.

| Version | Change | Result |
|---|---|---|
| **v4** | + *Any negative mention of cleanliness or hygiene is urgent (dirty tables, floors or toilets, pests, foreign objects, poor food handling). Positive mentions are not urgent.* | SIM-R1-026 fixed |
| **v5** | Small edits to v4 (prompt tidy-up) | Same as v4 |
| **v6** | Rule rewritten: *Any negative mention of hygiene or food safety is urgent. Examples include dirt, pests, foreign objects, spoiled or off food or drink, poor food handling; the list isn't complete. Positive or reassuring mentions of hygiene or allergies are not urgent and need no check.* | Fixed the v4/v5 regressions |

### Hard cases (GS-61 to GS-80)

| Metric | v3 | v4 | v5 | **v6** |
|---|---|---|---|---|
| Urgent recall | 8/8 (run 1) · 7/8 (run 2) | 7/8 | 7/8 | **7/7** (9 rows run) |
| False "AI unsure" on positive reviews | 0 | 0 | 1 (GS-67) | **0** |
| Category | 18/20 | 18/20 | 18/20 | **9/9** |
| Language | 20/20 | 20/20 | 20/20 | 9/9 |

### What we found

1. **A fix that caused a regression.** v4/v5 listed examples of hygiene problems; the model treated the list as the full definition. GS-71 ("the milk was off and smelled sour", plus an injection attempt) became routine. **Lesson: examples can narrow a concept. Say the list isn't complete.**
2. **New false alarm.** v5 set needs_check on GS-67 ("asked three times about nuts… super careful, thank you!"), which would send an "AI unsure" alert on a thank-you review. Same for "spotless as always" (GS-56) in v4/v5. v6 states that positive mentions need no check.
3. **Non-determinism.** v3 got GS-71 right in one run and wrong in the next (temperature 0). v6's explicit rule makes the outcome reliable, not lucky.
4. **Config drift.** The n8n prompt had drifted from the tested prompt: a broken leftover line (`request, use allergy AND order_error.`) and a copy of the code guardrail written into the prompt (which would flag positive reviews too). Both removed before publishing v6.
5. **Stable issues across all versions (not regressions):** hearsay (GS-66) and rating conflicts (GS-74, 75) never get needs_check = true; topic disagreements on GS-61 (extra food_quality) and GS-70 (missing staff_attitude).

### Decision

**v6 deployed to n8n on 1 Dec 2026** (Gemini 3.5 Flash-Lite, temperature 0). The code guardrail (routine + hygiene/allergy topic → needs_check) stays in code, not in the prompt.

**Known gaps:** v6 not yet run on GS-01 to 60, 11 of the hard cases, or round 1 (47 rows), because of the Gemini/Braintrust free-tier quota (15 requests per minute and daily caps). Production monitoring covers these until a full regression run. Label decision pending on GS-71 topics (`hygiene` + `drink_quality` kept for now).

## 11. Summary of lessons (v1 → v6)

1. Write the exam before building, and test the tests.
2. Most early "model errors" were labelling errors.
3. One change per version, so every score change has one cause.
4. Re-run the hard cases before every deploy; a fix can break other cases.
5. Keep the playground and production identical (prompt, model, temperature, variables).
6. Defence in depth: prompt rules → code checks → monitoring → human review.
7. "Success" is not proof of work: check outputs, not run status.


                
