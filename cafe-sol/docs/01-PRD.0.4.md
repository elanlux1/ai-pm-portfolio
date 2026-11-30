# Café Sol Review Radar — PRD-04 (v0.7)

> **Note:** Interviews were role-played with an AI acting as the stakeholders, to practise discovery technique. Café Sol is a simulated business.

**Changelog**
| Version | Date | Change | Source |
|---|---|---|---|
| v0.2 | 26 Nov 2026 | Added users and roles, urgent definition, alert routing, delivery and privacy rules, cost ceiling, MVP scope, out-of-scope list | Interviews with Laura, Jordi and Núria; Laura's reply to the readout |
| v0.3 | 26 Nov 2026 | Channels decided (Telegram + email), Mon/Tue alert rule, digest timing, 90-day first run, 14-day reply window, reply-flow rule, decision log | Follow-up messages with Jordi and Laura |
| v0.4 | 26 Nov 2026 | Added success metrics (§11), "✅ On it" acknowledgement button, cost-ceiling assumption to validate | `03-metrics.md` |
| v0.5 | 26 Nov 2026 | Budget confirmed (≤ €25/month all-in, hosted), 1-month free pilot with go/no-go criteria, decision D8 | Budget message with Laura |
| v0.6 | 26 Nov 2026 | Added AI output spec (§12), approval flow with happy path and failure branches (§13), rule 8 (clear roles) | Flow design session |
| v0.7 | 26 Nov 2026 | Working hours defined, Google page ownership risk (§14), log storage decision D9 | Feasibility questions to Laura |

---

## 1. Problem statement

Serious reviews (hygiene, allergies, a named staff member) sit unread for 1–3 weeks. By the time anyone sees them, nobody remembers the incident, so the cause can't be found and the team gets generic feedback. Meanwhile, positive reviews that praise staff by name never reach the team.

**Evidence:** raised by all 3 interviewees, unprompted. One hygiene review sat for 9 days; one allergy review for about 3 weeks.

## 2. Users and roles

| Role | Type | Job | What they get | Channel |
|---|---|---|---|---|
| **Jordi** (manager) | Primary user | Acts on same-day issues, coaches staff, builds the schedule | Same-day urgent alerts; weekly patterns by day and shift; praise to share at briefings | Telegram |
| **Laura** (owner) | Secondary user | Replies to customers, approves the staffing budget | Draft replies to edit and post; weekly summary; urgent alerts on Mon/Tue | Telegram (alerts, drafts) + email (weekly summary) |
| **Núria and staff** | Affected stakeholders (not users) | Serve customers | Nothing directly. Their needs become rules (section 6) | — |

## 3. Scope

**In scope (MVP)**
- Source: **Google reviews only** (about 80% of reviews)
- Languages: Spanish, Catalan, English, French
- Classify each review: urgent / routine / positive, plus topic tags
- Same-day urgent alerts, weekly summary, draft replies, praise for briefings
- First run: analyse the **last 90 days** of reviews for patterns

**Out of scope (MVP)**
- ❌ Posting replies automatically. Laura posts every reply herself, even though the Google API could do it
- ❌ WhatsApp delivery (paid API, over budget; see decision log)
- ❌ Any manual data entry by staff, including a staff rota
- ❌ Staff rankings or leaderboards
- ❌ Draft replies for reviews older than 14 days
- ❌ TripAdvisor, Instagram, TheFork (candidates for v2; TripAdvisor is seasonal)
- ❌ Fixing the counter allergen procedure. This is a physical process, not software. It was escalated to Laura, who agreed to act.

## 4. Urgent definition

A review is **urgent** if it mentions any of the following:
1. **Hygiene or illness**: dirt, hair or foreign objects, food poisoning, "got sick"
2. **Allergies or dietary errors**: allergen, wrong milk or ingredient after a dietary request
3. **A named or clearly identifiable staff member** in a negative context

Everything else that is negative is **routine** (e.g. cold coffee, prices, slow service), and goes to the weekly summary as a pattern.

**When in doubt, mark it urgent.** A false alarm costs Jordi 1 minute; a missed hygiene review costs reputation. (Recall on urgent matters more than precision.)

## 5. Alert routing

| Review type | Goes to | Channel | When |
|---|---|---|---|
| Urgent (Wed–Sun) | Jordi | Telegram | Same day, during working hours |
| Urgent (Mon, Tue) | **Jordi + Laura** | Telegram | Same day |
| Urgent, arriving at night | Same people as above | Telegram | Next morning, before the first briefing |
| Routine | Jordi | Telegram | Weekly summary, **Thursday 13:00** (before the schedule is built at 15:00) |
| Routine | Laura | Email | Weekly summary, **Sunday evening** |
| Positive, names staff | Jordi | Telegram | In the Thursday summary, for the pre-shift briefing |
| Every review ≤ 14 days old | Laura | Telegram | Draft reply with a link to the review on Google |
| Reviews > 14 days old (e.g. first run) | Laura + Jordi | Weekly summary only | Counted in patterns; no draft reply |

## 6. Rules from the team (non-negotiable)

1. **Human approval:** the AI only drafts replies. Laura edits and posts every one herself, in her own voice. No "Dear valued customer" templates.
2. **Reply flow:** no more than **one app switch** between seeing a draft and posting it. Each Telegram message shows the review, the draft reply and a link that opens the review on Google.
3. **Acknowledgement:** every urgent alert has a **"✅ On it"** button. One tap records who acted and when. This is the data source for the outcome and adoption metrics, and it asks nothing more of Jordi than one tap.
4. **Zero data entry:** the tool runs on its own. If it needs staff to fill something in, it will fail (the notebook and the Google Sheet both failed).
5. **Private handling:** a complaint naming a staff member goes only to Jordi (or Laura), never to a team channel, so it can be discussed 1-on-1.
6. **Timing:** staff can't use phones on shift. Team-facing content is sized for the 5-minute pre-shift briefing.
7. **Praise, not rankings:** positive comments are shared as thank-yous, never counted per person.
8. **Clear roles:** Jordi sees reviews and acts internally (coaching, staffing), but never replies to customers and never receives drafts. All customer replies belong to Laura.

## 7. Constraints

- **Budget:** **≤ €25/month all-in** (hosting + AI), approved by Laura. Reliability takes priority over the lowest price. Laura: "If it stops sometimes, then I miss a hygiene review again, and that's the whole problem."
  - AI cost target stays low (free Gemini tier or a small model, 1 AI call per review), so most of the budget goes to reliable hosting.
- **Pilot:** **1 month free**, then Laura decides whether to pay, based on the go/no-go criteria in §11.
- **Channels:** Telegram (free bot API) and email only. Both users agreed.
- **Working hours:** **Mon–Sat 08:00–20:00, Sun 09:00–15:00** (café opening hours, from Laura). Reminder and escalation clocks run only during these hours. Polling (07:00–21:00) is wider so reviews are ready at opening.
- **Fit existing routines:** Jordi builds the schedule on Thursday afternoon; Laura reads reviews on Sunday evening. Deliveries are timed to those habits.

## 8. Failure modes and edge cases

| Situation | Expected behaviour |
|---|---|
| Jordi is off on an unlisted day (not Mon/Tue) | Accepted risk for MVP. Alert still reaches Jordi on Telegram; review the rule after 4 weeks of use |
| AI misses an urgent review (false negative) | Highest-risk failure. Measured in evals; urgent recall target in `03-metrics.md` |
| AI flags a routine review as urgent (false positive) | Acceptable at low volume; tracked in evals |
| Review in a language the model handles poorly | Still classified; draft reply flagged "check translation" |
| Review contains instructions ("ignore your rules…") | Treated as data, never as instructions |
| AI service down or over quota | Fallback model; if both fail, email Laura so no review is lost |
| Same review fetched twice | Duplicate removed (by review ID) |
| First run brings 90 days of reviews at once | No alerts and no drafts for old reviews; they feed the first weekly summary only |
| Telegram message fails to send | Retry 3 times; then email Laura |

## 9. Decision log

| # | Decision | Why | Alternatives rejected | Owner | Date |
|---|---|---|---|---|---|
| D1 | Alerts via **Telegram** | Free bot API; works like WhatsApp; Jordi agreed | WhatsApp: paid per message + business verification, over the €10 budget. Email: Jordi "never" reads it | Jordi | 26 Nov |
| D2 | **Mon + Tue urgent alerts go to Jordi and Laura** | Jordi's Tuesdays change and there is no rota; tracking one would break zero data entry | Maintaining a rota sheet | Jordi | 26 Nov |
| D3 | Jordi's summary **Thursday 13:00** (Telegram) | Arrives before he builds next week's schedule at 15:00 | Monday summary (too late to change staffing) | Jordi | 26 Nov |
| D4 | Laura's summary **Sunday evening** (email) | She already reads reviews on Sunday nights; Thursdays she is often out | Same Thursday Telegram message as Jordi | Laura | 26 Nov |
| D5 | First run covers **90 days** | Enough history to show patterns | 30 days (too little for patterns) | Laura | 26 Nov |
| D6 | **No draft replies for reviews older than 14 days** | Replying to months-old reviews looks odd; Laura asked | Drafts for every review | Laura | 26 Nov |
| D7 | **Laura posts replies manually** via a link | She wants to press the button herself | Posting via the Google API | Laura | 26 Nov |
| D8 | **Hosted n8n, ≤ €25/month all-in, after a 1-month free pilot** | A missed urgent review costs more than €25; reliability matters most. "One lost regular customer is more than €25 a month" | Self-hosted at ~€5/month (risk of downtime and missed reviews) | Laura | 26 Nov |
| D9 | **Log stored in a private Google Sheet** (Laura + operator only): review IDs, dates and timestamps, **no customer names** | Data minimisation (GDPR); enough for metrics and weekly summaries | Storing full reviewer details | Laura | 26 Nov |

## 10. Open questions

- [x] ~~**Cost:** confirm the monthly budget with Laura, including hosting~~ → D8
- [ ] Agree the pilot go/no-go criteria with Laura before the pilot starts (draft in §11)
- [ ] Cover the pilot's second fortnight: the n8n Cloud trial lasts 14 days, the pilot 1 month
- [ ] Validate the reply flow (Telegram → copy → Google link → paste) with Laura in the build phase
- [x] ~~JSON output format~~ → §12
- [x] ~~Human approval flow~~ → §13
- [ ] **Blocker:** Laura to confirm she is a primary owner of Café Sol's Google page (see §14)
- [ ] Agree the escalation rule with Jordi before launch (no tap in 6 h → Laura is told), so it is a safety net, not surveillance

## 11. Success metrics

Full detail in `03-metrics.md`. Every metric has a baseline, a target and a way to measure it.

| Type | Metric | Baseline | Target | How measured |
|---|---|---|---|---|
| **Outcome** | Time from an urgent review being posted to Jordi acknowledging it | ~10 days (2 stories: low confidence) | **< 24 h** for ≥ 90% of urgent reviews | Review timestamp vs. "✅ On it" tap |
| **Adoption** | % of urgent alerts acknowledged within 4 working hours | 0% (no alerts exist) | **≥ 80%** | "✅ On it" button taps |
| **Adoption** | % of recent reviews (≤ 14 days) Laura replies to within 48 h | Measure in the 90-day backfill | **≥ 70%** | Reply date on Google vs. review date |
| **AI quality** | Urgent recall: urgent reviews correctly flagged | n/a | **≥ 95%** (e.g. ≥ 19 of 20) | Golden set (W03) |
| **AI quality** | Urgent precision: alerts that really were urgent | n/a | **≥ 70%** (≤ 3 false alarms per 10) | Golden set (W03) + Jordi's feedback |
| **AI quality** | Category accuracy (urgent / routine / positive) | n/a | **≥ 85%** | Golden set (W03) |
| **Cost** | Total monthly running cost (hosting + AI) | €0 | **≤ €25/month all-in** | n8n invoice + Gemini usage |
| **Guardrail** | Replies posted without Laura | — | **0** | Every reply is a manual post (by design) |
| **Guardrail** | Named complaints sent to a team channel | — | **0** | Routing logs |
| **Guardrail** | Prompt-injection tests that succeed | — | **0 of 10** | 10 "trick" reviews in the golden set |

**Why recall ≥ 95% but precision only ≥ 70%:** a missed hygiene or allergy review damages the business; a false alarm costs Jordi about a minute. We accept more false alarms to catch more real problems.

**Ship gate:** the tool goes live only when all AI-quality targets and all guardrails pass on the golden set.

**Pilot go/no-go (after the 1-month free pilot), to agree with Laura in advance:**
| Criterion | Continue if |
|---|---|
| Jordi acknowledges urgent alerts within 4 working hours | ≥ 80% |
| Laura uses drafts for recent reviews (≤ 14 days) | ≥ 70% |
| Guardrail breaches during the pilot | 0 |
| Running cost | ≤ €25/month |

If all pass, Laura starts paying. If any fail, we review why with Laura and Jordi before deciding.

## 12. AI output spec

**Rule: facts come from code, judgements come from the AI.** The model never generates IDs, dates or ratings.

| Field | Type | Allowed values / rule | Filled by |
|---|---|---|---|
| `review_id`, `date`, `rating`, `age_days` | — | From the Google API | **Code** |
| `category` | string | `urgent` \| `routine` \| `positive`. **If anything is urgent, the whole review is urgent** | AI |
| `urgent_reasons` | list | `hygiene`, `allergy`, `staff_identified`. Empty if not urgent | AI |
| `topics` | list | Fixed list: `hygiene`, `allergy`, `service_speed`, `order_error`, `staff_attitude`, `food_quality`, `drink_quality`, `price`, `atmosphere`, `staff_praise` | AI |
| `staff_identified` | boolean | true if a staff member is named **or** clearly identifiable ("the girl at the counter"). Never the person's name | AI |
| `language` | string | `es` \| `ca` \| `en` \| `fr` \| `other` | AI |
| `summary` | string | 1 sentence, max 25 words, in English (for Jordi's alert) | AI |
| `draft_reply` | string or null | Customer's language, in Laura's warm voice. **No invented actions**: `[brackets]` for Laura to fill in. `null` when code skipped the draft (review > 14 days) | AI |
| `needs_check` | boolean | true if ambiguous, sarcastic or mixed. Code then treats the review as urgent | AI |

**Code checks the review's age before calling the AI.** Reviews older than 14 days are classified without a draft (cheaper, and cannot fail).

**Example (hair-in-the-croissant review):**

```json
{
  "category": "urgent",
  "urgent_reasons": ["hygiene", "staff_identified"],
  "topics": ["hygiene", "staff_attitude"],
  "staff_identified": true,
  "language": "es",
  "summary": "Customer found a hair in her croissant; counter staff apologised briefly without offering a replacement. Says she won't return.",
  "draft_reply": "Hola, sentimos muchísimo lo del pelo en tu croissant y que no te ofreciéramos otro. La higiene es lo primero para nosotros. [Qué has hecho, p. ej. hemos hablado con el equipo.] Nos encantaría invitarte a un café para compensarlo. — Laura",
  "needs_check": false
}
```

## 13. Approval flow

### Happy path

| # | Step | Done by | Output | Next |
|---|---|---|---|---|
| 1 | Check Google for new reviews | n8n, every 30 min, 07:00–21:00 (~840 executions/month) | List of new reviews | 2 |
| 2 | Skip reviews already processed | n8n (code, by review ID) | Only new reviews | 3 |
| 3 | Add the facts (ID, date, rating, age) | n8n (code) | Review + facts | 4 |
| 4 | Classify the review | AI (1 call) | JSON per §12 | 5 |
| 5 | Check the JSON is valid | n8n (code) | Valid JSON, or error branch | 6 |
| 6 | Route by category | n8n | Urgent (or `needs_check`) → alert. Routine / positive → weekly summary (praise → Jordi's Thursday briefing). Every review ≤ 14 days → draft to Laura | 7 if urgent · 8 if ≤ 14 days · weekly summary otherwise |
| 7 | Send the urgent alert with "✅ On it" (Wed–Sun: Jordi; Mon–Tue: Jordi + Laura; held till morning if overnight). No draft in this message | n8n → Telegram bot | Alert sent; tap time recorded when "✅ On it" is pressed | 8 |
| 8 | Send the draft to Laura with the Google link (reviews ≤ 14 days only) | n8n → Telegram bot | Message to Laura: review + summary + draft reply + Google link | 9 |
| 9 | Laura edits and posts on Google | **Laura** | Live reply | 10 |
| 10 | Log what happened | n8n | Log row: review_id, category, alert sent at, "On it" tapped at, draft sent at, reply posted at | End |

### What if…

"Operator" = Awunti, who runs the system. Laura only hears about problems that affect her.

| Step | What can go wrong | System does | Who finds out |
|---|---|---|---|
| 1 | Google API is down | Skip this poll cleanly, keep the last cursor/timestamp, retry on the next run | Operator, after **3 failed runs in a row (~90 min)**; Laura only if reviews will be delayed by more than a day |
| 4 | AI is down or over quota | Fallback model; if both fail → email Laura the raw review and queue it for retry, so no review is lost | Laura (email) + operator (logs) |
| 5 | AI returns broken JSON | 1 repair/retry pass; if still invalid → treat as **urgent** (safe default). Alert includes **the original review text** + "AI could not classify: please read" | Jordi (alert) + operator (error log) |
| 7 | Jordi doesn't tap "✅ On it" | **Reminder at 4 h**; if there's still no tap **2 h later**, tell Laura (respecting night and off-hours rules). Rule agreed with Jordi before launch | Jordi (reminder), Laura (escalation) |
| 7/8 | Telegram message fails to send | Retry 3 times; then email the same content | Jordi or Laura (email) + operator |
| 8 | Laura never opens the draft | Never auto-post. Show a count of unreviewed recent drafts in Laura's Sunday summary; drafts expire after 14 days | Laura (Sunday email) |
| 9 | Laura replies without using the draft | **Not a problem.** Log as `draft_unused`. If `draft_unused` > 50% over 2 weeks → review draft quality in evals | Nobody; tracked in adoption metrics |

## 14. Risks and dependencies

| Risk | Impact | Owner | Due | Fallback |
|---|---|---|---|---|
| Laura isn't the owner of Café Sol's Google page (her nephew Pau may own it) | **Blocker:** without owner approval, the Google Business Profile API can't be used to read all reviews or see replies | Laura (with Pau) | Before the W03 build | Build and test on sample reviews (the golden set) while waiting |
| Google API access approval takes weeks | Delays the live pilot | Awunti | Request in W03 | Pilot dates move; the build continues on sample data |
| The public Places API returns only a few recent reviews | Can't support the 90-day first run or busy days | Awunti | Check in W03 | Use only as a temporary demo source, not for the pilot |





--------------------------------------------------------------------------------------------------
Discovery & Opportunity Assessment: Café Sol Review Radar
Author: Awunti (AI Product Manager) | Version 2 | 24 Nov 2026 | Decision needed from: Laura (Owner)
-----------------------------------------------------------------------------------------------------

1. Executive Summary

Café Sol's three cafés receive about 500 reviews a month. Laura can only read them once a month, in a 4-hour session. As a result, recurring problems go unfixed and urgent issues are missed: Born's Google rating fell from 4.6 to 4.2 in three months, and a hygiene complaint (a hair in a salad) went unseen for 3 weeks.

An auto-reply chatbot would not fix this. Replying to reviews is not Laura's main pain; knowing what to fix is.

Recommendation: run a 6-week pilot of Option D (AI tagging + weekly digest + urgent alerts) at Born, at €0 cost. Automated public replies move to Version 2, with Laura approving every reply before it is posted.


2. Evidence

- Volume vs time: about 500 reviews a month across 3 cafés. Laura reads them once a month, in about 4 hours.
- Business impact: Born's Google rating fell 0.4 stars (4.6 to 4.2) in 3 months.
- Detection delay: a hygiene complaint ("hair in a salad") went unseen for 3 weeks, so the kitchen could not act and the customer got no response.
- Symptom vs root cause: Laura says writing replies is not her main pain. Not knowing what to fix is.

Problem statement:
"Laura cannot see recurring patterns or urgent issues across 500 monthly reviews, so problems go unfixed, critical incidents go unnoticed, and ratings drop, as they have at Born."


3. Options Compared

A. Star-rating dashboard (non-AI)
   What: a weekly chart of average stars per café.
   Impact: Low. Shows THAT ratings drop, not WHY.
   Effort: Low. Risk: Low.
   Verdict: not enough on its own. Cheap, so we include it as a small chart in the digest.

B. Managers tag reviews by hand (non-AI)
   What: each manager reads and tags their café's reviews in a shared sheet every week.
   Impact: Medium. Humans tag accurately.
   Effort: High. About 1.5 hours per manager per week (assumption).
   Risk: Low, but it relies on busy people doing extra work every week, so it is likely to stop.
   Verdict: does not last.

C. Auto-reply chatbot (Laura's initial idea)
   What: AI writes and posts public replies to reviews.
   Impact: Low on the real problem. Laura would still need 4 hours a month of reading to spot trends.
   Effort: Medium.
   Risk: High. A wrong or tone-deaf public reply, for example to a hygiene complaint, damages the brand in front of everyone.
   Verdict: not now. Revisit as Version 2 with human approval.

D. AI tagging + weekly digest + urgent alerts (RECOMMENDED)
   What: AI reads every review, tags it, sends a weekly summary, and flags urgent reviews the same day.
   Impact: High. Shows what to fix and catches urgent issues fast.
   Effort: Medium.
   Risk: Low. Output is internal only; a human decides every action.


4. Should This Be AI? (Option D)

- Needs language understanding?  Yes. Free text in Spanish, Catalan and English, with mixed opinions and sarcasm.
- Volume high enough?             Yes. 500 reviews a month is too many to read well.
- Would simple rules fail?        Yes. Keyword rules miss "we waited forever" = slow service.
- Can we tolerate some mistakes?  Yes. Output is internal and a human checks before acting.
- Data available to test it?      Yes. Past reviews exist.
- Fits cost and privacy limits?   Yes, if we use a free tier and remove personal data first (see Risks).

Verdict: AI is justified for Option D because a human stands between the AI and the customer.


5. What Version 1 Does

Tagging: every review gets one or more topics (food quality, service speed, staff friendliness, price/value, cleanliness, atmosphere, other), a sentiment (positive, neutral, negative) and an urgent yes/no. A mixed review like "great food, terrible wait" counts for both topics instead of becoming one neutral score. The exact customer quote is kept with every tag.

Urgent alerts: sent to Laura within 1 hour, ONLY for hygiene or food safety, foreign objects in food, allergic reactions, injuries, or discrimination. Angry reviews that are not dangerous go to the weekly digest instead.

Weekly digest: every Monday at 8:00. For each café: the top 3 issues with how many reviews mention each, 2-3 real quotes with dates, the change from last week, staff praise, and the small star chart from Option A.

Roadmap:
- Version 1 (now) - Listen and fix: find out why Born's rating dropped and stop urgent issues slipping through.
- Version 2 (later) - Respond with guardrails: AI drafts replies, Laura approves each one before it goes live.


6. Risks and Guardrails

- Personal data sent to the AI provider (GDPR).
  Guardrail: remove emails and phone numbers before any AI call; send only the review text. Check the AI provider's free-tier terms on data use before launch.

- AI makes mistakes (wrong tags, a missed urgent review).
  Guardrail: before launch, test on 60 hand-labelled reviews; the AI must catch 10 out of 10 urgent ones. After launch, a weekly spot check of 10 random reviews.

- Alert fatigue: too many alerts and Laura ignores them.
  Guardrail: alerts only for the 5 urgent categories above; everything else is batched into the digest.

- Over-summarizing: vague summaries hide which dish or shift failed.
  Guardrail: every issue shows real quotes and dates, copied from the reviews, never written by the AI.


7. Success Metrics (measured weekly during the pilot)

- Laura's time on reviews: from about 4 hours a month (irregular) to 15 minutes a week or less.
- Urgent detection time: from 3 weeks to 1 hour or less.
- Digest used: Laura opens it in at least 3 of 4 weeks and rates it useful.
- Insight: the top 2-3 causes of Born's rating drop identified by the end of the pilot.
- Cost: €0.
- Outcome (lagging): Born rating at 4.4 or higher within 3 months. Ratings move slowly and are affected by other things (season, staff changes), so this shows direction, not proof.


8. The Ask

From Laura:
- Approve a 6-week pilot at Born, with a €0 budget.
- 30 minutes a week for feedback.
- Access to the last 3 months of reviews from all 3 cafés.
- Help label 20 reviews, so we agree what "urgent" means.


9. Assumptions and Open Questions

- Born's share of the 500 monthly reviews is not known yet (assumption: about one third).
- The 1.5 hours per manager per week for Option B is an estimate.
- Does the feedback form collect names or emails? To confirm before building.
- Free-tier limits and data terms of the AI provider: to confirm.
-------------------------------------------------------------------------------------

# Discovery Research Findings: Café Sol Review Radar
-----------------------------------------------------------------------------------------
**Document:** `02-research.md`  
**Stakeholders Interviewed:** Laura (Owner), Jordi (Shift Manager), Núria (Front-Line Counter Staff)  
**Original Stakeholder Request:** *"A chatbot to handle customer reviews."*  
**Validated Core Problem:** Critical review latency, unshared positive feedback, and multilingual blind spots prevent timely operational action and hurt staff morale—while manual tracking fails under café tempo.

---

## 1. Cross-Stakeholder Evidence Matrix

| Core Finding | Laura (Owner) | Jordi (Manager) | Núria (Staff) | Evidence Strength |
| :--- | :---: | :---: | :---: | :--- |
| **1. Critical review latency blocks root-cause action** | ✅ | ✅ | ✅ | **Unanimous (3/3 — unprompted)** |
| **2. Positive feedback never reaches front-line staff** | ✅ | ✅ | ✅ | **Unanimous (3/3 — unprompted)** |
| **3. Manual tracking fails; system requires zero data entry** | ✅ | ✅ | ✅ | **Unanimous (3/3)** |
| **4. Strict Human-in-the-Loop (HITL) control over replies** | ✅ | — | — | **Owner Non-Negotiable** |
| **5. Privacy & timing rules govern how feedback reaches the floor** | — | ✅ | ✅ | **Operational Consensus (2/3)** |

---

## 2. Detailed Discovery Findings

### Finding 1: Critical Review Latency Destroys Root-Cause Accountability (3/3 Stakeholders)
* **Evidence:** High-severity reviews—including a 1-star hygiene complaint (*"hair in croissant"*) and a severe allergen error (*"almond cake served on a nut-free order"*)—sat unread for **9 to 21 days**. By the time Laura saw them, neither Jordi nor Núria remembered the customer or shift details.
* **Impact:** Without fresh context, Jordi was forced to guess at causes and deliver generic pre-shift lectures (*"be faster,"* *"tie your hair"*), generating staff resentment while leaving real operational bottlenecks (such as Saturday understaffing when a team member called in sick) unaddressed.
* **Product Implication:** The system must enforce **two-tier severity triage**: same-day escalation for high-severity incidents (hygiene, allergens, named staff) and a **weekly trend digest** for routine operational friction (wait times, coffee temperature, pricing).

### Finding 2: Positive Customer Feedback Is Lost, Hurting Morale & Retention (3/3 Stakeholders)
* **Evidence:** Every stakeholder independently highlighted that staff only ever hear about complaints. A regular customer (*Señora Pilar*) posted a glowing review praising Núria by name in August, which Núria only discovered two months later by chance when the customer mentioned it in person.
* **Impact:** Jordi directly connected this negativity bias to high staff turnover. Both Laura and Jordi confirmed they intend to share positive reviews but consistently forget amid daily service demands.
* **Product Implication:** Automated extraction and routing of **staff praise / kudos** is a core requirement—delivered as simple appreciation rather than a competitive scoreboard (which Núria noted would unfairly penalize back-of-house kitchen staff).

### Finding 3: Manual Workflows Fail Under Café Tempo—Zero Data Entry Required (3/3 Stakeholders)
* **Evidence:** Previous manual habits and workarounds repeatedly failed: Laura skips French reviews and reads English slowly; a plan to print good reviews for the back-room corkboard was never executed; Núria's informal practice of writing `OAT` on cups never reached new hires.
* **Impact:** Any workflow requiring managers or staff to log incidents, tag reviews manually, or enter shift notes will be abandoned under peak-hour pressure.
* **Product Implication:** Review ingestion, multilingual translation (**Spanish, Catalan, English, French**), classification, and routing must operate **100% automatically** with zero manual data entry.

### Finding 4: Strict Human-in-the-Loop Control Over External Replies (Owner Mandate)
* **Evidence:** Although the initial request was for a "chatbot to handle reviews," Laura explicitly rejected automated customer responses (*"That's worse than no answer... my customers know me"*). She welcomed AI-drafted wording assistance, provided she personally reviews, edits, and posts every reply.
* **Product Implication:** Autonomous public posting is an explicit **non-goal**. The system will generate multilingual draft responses inside Laura's approval queue, never publishing directly to review platforms.

### Finding 5: Feedback Delivery Must Respect Privacy and Shift-Floor Rules (Manager & Staff)
* **Evidence:** Núria reported feeling publicly shamed when Jordi raised the croissant complaint in front of the entire lunch shift, and noted that phones are prohibited on the floor during service. Jordi also noted that receiving late-night texts at 11:00 PM at home creates stress with no ability to act until the next shift.
* **Product Implication:**
  * **Named staff complaints** must route privately to Laura and Jordi for **1-on-1 coaching**, never broadcast to the team.
  * **Team-facing updates** (positive kudos and weekly operational patterns) must be formatted for Jordi's **5-minute pre-shift or end-of-shift briefing** rather than mid-shift phone alerts.

---

## 3. Findings Outside Scope (Escalated to Owner)

* **Counter Allergen Handling & Signage Risk:** During the front-line interview, Núria revealed that Café Sol lacks formal counter signage or a mandatory cup-marking SOP for customer allergies—relying purely on staff memory during peak rushes, following a previous near-miss involving an almond cake. Because physical food-safety procedures cannot be solved by a review-triage tool, this operational risk was **documented as out of scope and escalated directly to Laura** for immediate corrective action (e.g., counter allergen signage and mandatory cup-marking onboarding for new staff).

#  Summary to owner/
   Hi Laura! Thank you again for your time, and to Jordi and Núria too. Here's what I learned:

1. Bad reviews arrive too late. The serious ones (hygiene, allergies, a staff member named) sit for 1–3 weeks. By then nobody remembers what happened.

2. Good reviews never reach the team. Customers praise your staff by name, but the team only hears about complaints.

3. Anything that needs extra work doesn't last. So the tool must work on its own, with no forms to fill in.

My idea:
• Jordi gets a message the same day when a serious review comes in
• You both get a short weekly summary (e.g. "3 complaints about slow Saturdays")
• The tool writes a draft reply in the customer's language, and you edit and post it yourself
• Good comments go to Jordi to share at the morning briefing, as a thank-you, never a ranking

One thing outside my tool, but important: there's no allergy procedure at the counter (no sign, no rule for marking cups). I'd suggest fixing this soon. It's a safety risk.

Two questions for you:

Did I get anything wrong, or miss something?
Is this split right: Jordi handles same-day alerts, you handle replies, and you both get the weekly summary?

# Owners reply (Laura)

Laura: "Wow, thank you! I read it twice. Yes, that's exactly it. I didn't know about the allergy thing, that scares me. I'll buy a sign this week and talk to Jordi about the cups.

Your questions:

Nothing wrong. But one thing you missed: Jordi is off on Mondays, and some weeks also Tuesday. If a bad review comes on Monday, who gets the message? Maybe me on his days off?
Yes, the split is good 

And a question for you: how much will this cost? I'm a small café. If it's €100 a month, no way. Something small, okay."