# CLAUDE.md: SiteLine

This file guides Claude Code when it works in `siteline/`. The root `CLAUDE.md` still applies: public repo, never stage `.env`, and use `git add <paths>`.

## What SiteLine is

An AI agent that works on support tickets. Every action it takes on a ticket needs human approval at the level the autonomy matrix sets.

- **Status:** pre-PRD. Nothing is built yet.
- **Persona:** to be confirmed by the PRD. The template's example is support/CX leads.

## Autonomy matrix (the design constraint)

| Action type | Agent behaviour |
|---|---|
| Read-only (look up a ticket, customer or knowledge base) | Runs autonomously |
| Internal write (tag, priority, internal note, draft reply) | Suggest only. A human applies it |
| External or irreversible (send to the customer, refund, close, delete) | Escalate for human approval |

Every tool the agent gets must map to one row of this table. If a tool doesn't fit a row, ask the user before adding it.

## Folder layout

- `docs/`: the PRD, following the structure of `../prd-saas/B2B`, and specs.
- `prompts/`: system prompts. The live prompt is always the evaluated version, copied word for word.
- `evals/`: golden set, labelling rules, scorers, pass thresholds and eval reports.
- `workflows/`: agent and workflow definitions.

Delete a folder's `.gitkeep` once the folder has real content.

## How we work (carried over from Café Sol)

- The user approves a plan before anything is built.
- Write the evals before building. Test the tests, and make one prompt change per version.
- Keep the playground and production identical: same prompt, model, temperature and variables.
- Defence in depth: prompt rules, then code checks, then monitoring, then human review.
- Use placeholders (`YOUR_*`) for every ID, credential, chat ID or email in the repo. Never include personal names or emails.
- Commit every changed file with a short message and a version label, then push to `origin main`.

## Open questions (fill these in from the PRD)

- Ticketing system and channel: Zendesk, Intercom, email or something else.
- Platform: n8n Agent, n8n workflow or something else.
- Model and its limits.
- Persona and success metrics.
