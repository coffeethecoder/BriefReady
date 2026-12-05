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

### Task 1.6: verify, gaps, brief, questions, export

- **Full verifier written now.** §15 splits verify into a rules-only path (1.6) and the model path (2.2). It is one function, so it was written once, with the model-path tests (invented quote, near-miss quote, injection, downgrades, repeated quotes) included now.
- **"Covered" means any overlap.** A rule hit is added as its own item only if no kept item overlaps it, whatever the category (§7.4.5 doesn't say). A long model quote like "online ordering if possible" already covers the "if possible" hedge.
- **Statements for rule items.** Confirmed: the request's own words ("5 pages"), since the brief field label gives context. Unclear with a known decision: `<decision label>: "<quote>"` (e.g. `Budget: "25k"`). Otherwise `"<term>" is not specific`. Missing: `<label>: not stated` (colon added; labels like "SEO work included or not" read badly without it).
- **`questionKey` added to `ReviewItem`** (optional), so an unclear item remembers which vague-term template its question should use.
- **Festival dates keep their lead-in word.** "before Diwali" is quoted, not "Diwali".
- **Questions with `decisionKey: "other"` are not deduplicated.** §7.7 dedupes by decision key, which would collapse every "other" vague term into one question.
- **Long quotes in questions.** If a quote is over 60 characters, the question quotes the vague term instead.
- **Model "missing" items for decisions that don't apply to the project type are removed**, so changing the type updates the missing list.
- **User edits survive rebuilds.** Edited brief fields, checklist entries and questions are kept when gaps/brief/questions rerun; deleted questions are passed as hidden item ids.
- **Known noise, deferred to the eval:** "small" in "a small bakery" is flagged (quantity lexicon). Lexicon changes need before/after eval numbers, so this waits for task 2.7.
