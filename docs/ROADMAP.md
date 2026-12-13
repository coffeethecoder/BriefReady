# Roadmap

BriefReady after CodeAstra: what's next, in order, and what each step needs. Everything keeps the core rule (no quote, no claim) and the privacy rule (nothing stored on the server).

## Next 1–2 months: prove it with real users

| Step             | What                                                                                                                       | Needs                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Real requests    | 40+ consented, anonymised client requests from freelancers; added to the eval as `source: "real"` and reported separately. | Freelancer communities in India (design, dev, content); a consent form. |
| User tests       | 5–10 timed sessions (by hand vs with BriefReady); "I would send these questions as written" (1–5); where people get stuck. | 20 minutes per person; the script in `docs/submissions/ROUND3_PLAN.md`. |
| Word-list rounds | Run `npm run lexicon:suggest` on every new eval; add only reviewed terms, logged with before/after numbers.                | Ongoing, about 30 minutes a week.                                       |
| Second provider  | A backup model on a different provider (OpenRouter free tier) so a Google outage doesn't drop everyone to rules.           | One env var; already supported (`LLM_FALLBACK_BASE_URL`).               |

## Next 3–6 months: depth

| Step                     | What                                                                                    | Needs                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Hindi in Devanagari      | Rules for Devanagari words and dates (amounts already work: "₹20 हजार").                | A small lexicon and test cases written with native speakers.                                  |
| Contradictions           | Spot "budget 50k… actually 40k" and ask which one holds, instead of picking one.        | A rule for repeated decisions with different values; eval cases exist (`edge-contradiction`). |
| More project types       | Video editing, photography, events, interior design: checklists and question templates. | One decision list and one template set per type, tested in the eval.                          |
| Templates per freelancer | Save your own question wording and rates, in the browser only.                          | Browser storage; no accounts.                                                                 |

## Later: optional, if users ask for it

- **Shareable brief link** without accounts (encrypted in the URL, nothing on the server).
- **WhatsApp / email paste helpers** that clean forwarded-message timestamps and signatures before analysis.
- **Quote builder** from the confirmed brief (pages × rate, revisions), clearly marked as the freelancer's own pricing, not advice.

## Not planned

Accounts, a database, storing client text on the server, sending messages for the user, contracts or legal advice. These conflict with the privacy promise or are out of scope.
