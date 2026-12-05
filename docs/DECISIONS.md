# Decisions

Dated log of technical decisions, places where the spec was silent, and prompt/lexicon/checklist changes with before/after eval numbers.

## 2026-12-05

### Task 1.3: data files

- **Shared decision keys merged.** Spec §11 lists `core_features` (website, mobile_app), `style_reference` (website, branding_design) and `maintenance` (website, mobile_app) under more than one project type, with slightly different labels. Keys must be unique, so each is listed once with all its project types in `appliesTo` and one combined label (e.g. "Core features (forms, booking, payments, login, user flows…)").
- **`reason` added to `Decision`.** §11 says reasons are shown on missing items and §7.5 uses them, but the §6 `Decision` type had no field for it. Added `reason: string`.
- **Missing reasons and hints written.** §11 gives reasons only for the 7 common decisions, and hints only for `page_count`, `budget` and `deadline_date`. I wrote one-sentence reasons and keyword hints for the rest. They are a first version, to be tuned with the eval (task 3.1).
- **Two extra question templates.** Lexicon kinds `scope-wide` and `responsibility` had no §12 template, so I added `vague:scope` and `vague:responsibility`. `time-relative` reuses `vague:time`, and `tech-vague` reuses `vague:usability`, as §12 groups them.
- **Lexicon categories per kind.** §10 gives no category per kind (except responsibility). Chosen: time and time-relative → dates; style, usability and tech-vague → constraints; quantity and scope-wide → deliverables; hedge → features; budget → budget.
- **Formal question variants written.** §12 gives only the friendly text. Formal variants keep the meaning, use no contractions and start with "Could you please".
- **Near-number terms.** `around`, `about` and `~` carry `nearNumberOnly: true`; the matching itself is done in `rules.ts` (task 1.5).

### Task 1.5: rules engine

- **Absolute vs relative dates by wording.** chrono-node marks values it fills in from the reference date as "certain" (e.g. "next week" has a certain day and month), so certainty alone can't tell absolute from relative dates. A date counts as absolute only if its text has a month name or `d/m` form and a digit, and no relative words (next, within, in, week…). Absolute without a stated year → unclear ("Year not stated.").
- **Frequencies and bare times are not dates.** chrono reads "a month" in "12 posts a month", and "at 10:00 AM", as dates. Both are skipped.
- **Approximate counts are unclear.** Spec §7.2.4 makes every count a confirmed candidate, but §18 expects "Around 12 posts a month" to be unclear. Counts preceded within 3 words by around/approx/about/~/under/max/up to are now unclear ("Approximate number."), the same rule §7.2.3 uses for money.
- **Money regex tightened.** Added `\b` before `rs`/`inr`/`usd`/`eur` (so "hours 5" is not read as "rs 5"), and the match no longer takes a trailing comma or space.
- **Rule hits are de-duplicated.** Overlapping hits of the same category collapse to one (unclear beats confirmed, then the longer span), so rules-only mode doesn't show "next week" twice (lexicon + chrono). A near-number term like "around" directly before a money or count hit is dropped, since that hit already says the amount is approximate.
- **Vague-term decision keys.** time/time-relative → `deadline_date`, style → `style_reference`, budget → `budget`; other kinds → `other`. "like X" → `core_features`.
