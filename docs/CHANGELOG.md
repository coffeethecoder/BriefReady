# Changelog

## 2026-12-05 (build window opened 10:00 IST)

- Added build spec (`BRIEFREADY_SPEC.md`) and `CLAUDE.md` working rules. Planning documents only.
- Task 1.1: scaffolded Next.js 16 (App Router, TypeScript strict, Tailwind 4, ESLint) with `create-next-app`; added Prettier, Vitest and Playwright with a smoke e2e test; `.env.example`; README stub. Replaced the template home page with a BriefReady placeholder and removed template images.
- Task 1.3: added `lib/types.ts` (spec §6, plus `Decision.reason`) and the data files `lib/data/lexicon.ts` (§10), `decisions.ts` (§11), `questionTemplates.ts` (§12) and `samples.ts` (§18), with unit tests for unique keys and data consistency. Where the spec was silent, the choices are logged in `docs/DECISIONS.md`.
- Task 1.4: added `lib/pipeline/prepare.ts`: length checks (20–10,000 chars after trimming), contact masking (emails and phone numbers with ≥ 10 digits), sentence split with exact offsets, and the normaliser (NFKC, lowercase, straight quotes, plain dashes, collapsed whitespace) with an index map back to the display text. Unit tests found and fixed an off-by-one in the index map after emoji: the map now has one entry per UTF-16 unit.
- Task 1.5: added `lib/pipeline/rules.ts` (vague-term lexicon matching with word boundaries and longest match, "like X" references, money, counts, chrono-node dates and festival words, de-duplication) and `lib/pipeline/projectType.ts` (keyword classifier). Added `chrono-node` (MIT). Choices where the spec was silent are logged in DECISIONS.md.
