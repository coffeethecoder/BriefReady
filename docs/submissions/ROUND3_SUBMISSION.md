# BriefReady: Round 3 final submission

CodeAstra India 2026 · Round 3 "The Final Round" · Team Coffee (solo) · 11–14 Dec 2026

| Item                      | Link                                                      |
| ------------------------- | --------------------------------------------------------- |
| Working project           | https://brief-ready-five.vercel.app (**no login needed**) |
| Source code repository    | https://github.com/coffeethecoder/BriefReady              |
| Roadmap                   | `docs/ROADMAP.md` in the repository                       |
| Testing and eval evidence | `docs/TESTING.md`, `eval/results/`                        |
| Build history             | `docs/CHANGELOG.md`, `docs/DECISIONS.md`, git log         |

**Try it in one minute (no login):** open the link → **Try the bakery example** → **Analyse request**. Hover a review card to see its words underlined in the request, open **Questions**, then paste a client reply into **Client replied?** (for example "1. Online ordering is a must-have. 4. ₹30,000, fixed.") and click **Update from reply**.

## Screenshots

![Info screen](../screenshots/info.jpg)

![Workspace after analysing the bakery request](../screenshots/desk.jpg)

![Questions and the client-reply step](../screenshots/questions.jpg)

![After the client's reply: points confirmed from the reply, quoted](../screenshots/reply.jpg)

## 1. What BriefReady does

A freelancer pastes a client's project request from WhatsApp or email. BriefReady marks every point **Confirmed**, **Unclear** or **Missing**, quoting the client's own words, then drafts an editable brief (filled only from confirmed points) and up to 7 questions to send back. When the client replies, BriefReady reads the reply and moves the points it settles to Confirmed, quoting the reply. **No quote, no claim:** it never presents a guess as a fact.

## 2. Complete list of features

**Getting started**

- Info screen that explains the product with a marked-up example, then opens the workspace; "How it works" brings it back; the browser's Back and Forward buttons move between them.
- No login, no accounts, nothing stored on the server.
- 6 sample requests, including one with hidden prompt-injection instructions.

**Analysis**

- Paste box (20–10,000 characters) with a live count; a longer paste is kept and blocked with "too long: shorten by N", never silently cut.
- **Mask contact details**: emails and phone numbers become [email] and [phone] in the request and in the client's reply.
- Project-type detection (website, mobile app, branding/design, content marketing, other) with manual override.
- Rules engine: 200+ vague terms in 10 groups, including **Hinglish** ("jaldi se jaldi", "kal tak", "achha sa", "shayad", "aap dekh lo"…); **Indian amounts** (2 lakh, 1.5L, 1 crore, 50 hazaar, ₹1,50,000/-, 15000 rupees, "बजट 20 हजार"); ranges and upper limits ("2-3 lakh", "4 lakh tak", "40k max") marked unclear; exact vs relative dates; 30+ Indian festival and season deadlines ("Diwali se pehle", "Holi tak", "shaadi season"); "like Uber" and "like https://…" references; WhatsApp export timestamps ignored.
- **AI step:** Google Gemini (`gemini-3.5-flash-lite`, free tier) runs in parallel with the rules. A backup model (`gemini-3.1-flash-lite`) is tried within the same budget if the first fails fast. After **5 seconds** the user gets the rules result straight away, with a quiet "Checked by rules" note.
- **Quote check:** every Confirmed or Unclear point must quote the request exactly or it is dropped; a confirmed quote containing a vague word becomes Unclear.
- 37 decision checklists across 4 project types; each decision not mentioned becomes a Missing point with a reason.

**Review and editing**

- Three linked panels on desktop, four tabs on mobile; two-way highlighting between the request and review cards.
- Filters by label; groups by category; rubber-stamp labels with icon and word (never colour alone).
- Relabel, edit, dismiss or restore any point; confirming asks what was agreed and how; every change marked "edited by you".
- Edits update the brief and questions instantly in the browser.

**Output**

- Brief with sections, "To be confirmed" fields, "client said" hints, deliverables checklist; copy as Markdown or plain text; print / save as PDF.
- Up to 7 questions, most important first, **a hand-written question for every one of the 37 decisions**, friendly or formal tone, edit, reorder, delete, add; copy as email or chat message; manual-copy fallback if the browser blocks the clipboard.
- **Client-reply step (new in Round 3):** paste the client's answers; numbered answers, the AI and the rules match them to open points; each answer must quote the reply exactly; vague answers stay Unclear; the brief fills in and answered questions drop off.

**Trust, reliability and privacy**

- Drafts saved only in the browser (validated on load; a corrupt or old draft is dropped with a notice instead of crashing); Clear removes them; a last-resort "Reset this page" screen.
- Request and reply text never logged (allow-list logger, tested); `Cache-Control: no-store`; CSP and security headers; per-IP rate limit; model calls capped at 10 a minute per instance with a 60-second pause after 3 failures; replies over 200 KB rejected; `<request>` tags typed by a client are defused.
- WCAG 2.1 AA: text + icon labels, keyboard use, visible focus, reduced motion, automated axe scan with 0 serious or critical issues.

## 3. Technical architecture and implementation

| Layer     | Choice                                                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router), React 19, TypeScript strict, hosted on Vercel (free tier)                        |
| UI        | Tailwind CSS 4, Radix UI (tabs, menus, dialogs), lucide-react icons, self-hosted OFL fonts                |
| Logic     | Pure TypeScript pipeline in `lib/pipeline`; chrono-node for dates; Zod for every input and model reply    |
| AI        | Google Gemini free tier through its OpenAI-compatible API, plain `fetch`, no SDK, no paid API             |
| API       | `POST /api/analyze` and `POST /api/reply`; stateless; no database                                         |
| Tests     | Vitest (118 unit tests), Playwright (8 end-to-end tests incl. axe), `npm run eval` (72 labelled requests) |

**Analysis pipeline** (pure functions, unit-tested): prepare (length check, masking, normaliser with an index map back to the original text) → rules ‖ AI in parallel → **verify** (quotes checked, vague confirmed items downgraded, rule findings the AI missed added) → gaps (checklists add Missing items) → brief (confirmed items only; a property test over 300 random item sets proves no unclear or missing text reaches the brief) → questions (up to 7, blocking first).

**Client-reply step:** the browser sends the reply, the open points and the order the questions were copied in. The server runs three matchers, most reliable first (numbered answer lines, the AI with the reply inside `<reply>` tags, the rules engine by decision), then `verifyReply` keeps only answers whose quote is exact text from the reply. The browser applies them and reruns gaps → brief → questions.

**AI guards:** one shared caller per server instance enforces the 5-second budget, the backup model, the per-minute cap and the 3-failure pause across both routes. Any failure returns null, and the same pipeline runs on rules only.

**Technically hard parts:** exact quotes after normalisation (an index map handles curly quotes, dashes and emoji); never letting a guess into the brief (verifier + property test); staying reliable on a free AI tier (budget, backup, cap, breaker, rules fallback); matching a free-text client reply to open points without inventing answers; and measuring all of it with a repeatable eval instead of anecdotes.

## 4. Improvements completed after Round 2

### 4.1 The three improvements named in Round 2

**Improvement 1: evidence-locked extraction that also finds what is agreed. Delivered.**

Prompt v2 (one item per decision; client questions and deferrals are unclear; no Missing for a covered decision); model "missing" items checked against checklist hints; new vague terms and hints; eval repeats each request (×3) and reports the mean, worst run and fallback rate; a backup model; and a fix so the AI call limits actually hold in production.

| Target (Round 2 PDF)      | Result (72 requests, Gemini ×3)                     | Met?      |
| ------------------------- | --------------------------------------------------- | --------- |
| Confirmed recall ≥ 85%    | 92.3% (worst pass 89.7%); held-out 94.9%            | Yes       |
| False confirmed ≤ 3%      | 3.5% (0% on the original 22 requests)               | Just over |
| 100% quote verification   | 100%                                                | Yes       |
| 0 invented facts          | 0 invented quotes; 3 misreadings found and reported | Yes\*     |
| Fallbacks ≤ 1 in 10 calls | 2.3% (backup model rescued 3 of 8 failures)         | Yes       |
| p95 ≤ 5 s                 | 3.8 s                                               | Yes       |

\*Every candidate was reviewed by hand; all quotes are exact text from the request. Misreadings: a WhatsApp timestamp as the deadline (fixed), a freelancer's quoted rate as the budget, a wedding date as the delivery date (known limits).

**Improvement 2: decision-gap detection on real requests, including Hinglish. Partly delivered; real requests were not possible.**

Delivered: Hinglish and Indian-context rules (43 Hinglish terms, lakh/L/crore/hazaar and Devanagari amounts, ranges and upper limits, 30+ festivals with "se pehle / tak"); fewer false Missing items ("brown and cream", "A4" now recognised); 34 more labelled requests (20 simulated clients and 14 edge cases, beyond the promised 20); a held-out set of 10 never used for tuning; the eval reports each source separately; and a reviewed word-list learning loop (`npm run lexicon:suggest`).

**Not delivered, and why:** 40+ real, consented client requests could not be collected in the 72-hour window (they need permission from freelancers and their clients). The targets are therefore reported on simulated requests, clearly labelled as such:

| Target (on real requests in the PDF) | Simulated clients (20) | Held-out simulated (10) | Met on simulated? |
| ------------------------------------ | ---------------------- | ----------------------- | ----------------- |
| Missing-decision recall ≥ 85%        | 91.7%                  | 95.2%                   | Yes               |
| Unclear recall ≥ 85%                 | 96.7%                  | 86.3%                   | Yes               |
| False missing ≤ 1 per 10 requests    | 0                      | 4.3 per 10              | No (held-out)     |

**Improvement 3: client-ready questions, validated with users, plus a client-reply update. Delivered, with simulated tests instead of real users.**

Delivered: the **client-reply step** (new capability, tested end to end); **question templates for all 37 decisions** (20 were missing and produced garbled questions such as "Could you confirm the will the client edit content later (cms)??"); and a style question that fits writing as well as visuals.

**Not delivered as promised:** the 5 timed tests with real users. Instead, five **simulated persona walkthroughs** (an AI agent playing five freelancers and using the app cold on desktop and mobile) found 7 problems, 6 of them fixed. They are not real users, so the rating target is not claimed.

| Target                                           | Result                                                                                 | Met?           |
| ------------------------------------------------ | -------------------------------------------------------------------------------------- | -------------- |
| Users rate "I would send these as written" ≥ 4/5 | Not measured (no real users); every question template rewritten and checked by a test  | Not measured   |
| Request → sendable questions in under 5 minutes  | 5–6 actions and about 3 s of analysis in every walkthrough (simulated, not human time) | Simulated only |

### 4.2 Other improvements since Round 2

- **Reliability:** saved drafts validated; reset screen; Back button no longer leaves the site; long pastes not silently cut; long words wrap; odd inputs tested (emoji-only, control characters, HTML/script, right-to-left text, malformed JSON, 200 KB bodies: all 200 or 400, none 500); double clicks run once; AI call limits fixed.
- **Usability** (from the walkthroughs): requirement phrasing no longer flagged as a hedge; empty "What was confirmed?" field with focus moved into it; one-line tab labels on phones; correct questions for approximate word counts.
- **Accessibility:** automated axe scan (e2e test 8): 0 serious or critical WCAG 2.1 AA issues on the info screen, results, questions and mobile.
- **Documentation:** README checked from a fresh clone (install, tests, run, API); `docs/ROADMAP.md`; architecture, testing, privacy, decisions and changelog updated.

## 5. Testing details

| Layer          | What                                                                                                                                                                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (118)     | Normaliser and index map, every rule kind, Indian amounts, Hinglish, festivals, verifier, gaps, brief property test, questions (a template for every decision), exports, API routes, logger, AI adapter (mocked failures, backup, cap, breaker), drafts, client reply. |
| End to end (8) | Production build: analyse and highlight; confirm with a note; copy as email; rules-only note; reload and Clear; bad draft, Back button, too-long paste; client reply fills the brief; axe accessibility scan.                                                          |
| Eval (72)      | Spec §13 metrics per source (samples, synthetic, simulated clients, held-out); Gemini runs ×3; results committed in `eval/results/`.                                                                                                                                   |
| Walkthroughs   | 5 simulated personas, desktop and mobile, real browser; findings and fixes in `docs/TESTING.md`.                                                                                                                                                                       |
| Other          | API fuzzing with bad inputs; fresh-clone check of the README; live-site check after deploy.                                                                                                                                                                            |

## 6. What does not work yet

- **No real data:** test requests and user tests are simulated (see 4.1). Real ones are roadmap item 1.
- **Count ranges** ("10-12 pages", "150-200 words") can be marked confirmed instead of unclear.
- **The word list alone generalises poorly:** rules-only unclear recall is 58.8% on unseen wording; Gemini covers this, but when it is down (about 2% of calls in the final eval) results are weaker.
- **Contradictions** ("budget 50k… actually 40k") are not detected.
- **Who said it:** a freelancer's own rate quoted in an email thread can be read as the client's budget; an event date (a wedding) can be read as the delivery date.
- A quote containing a listed vague word stays Unclear even when clear in context ("approves everything"); one click relabels it.
- Hindi in Devanagari: only amounts are understood by the rules.
- Drafts live in one browser only (by design: no accounts); the rate limit is per server instance.

## 7. Roadmap

1. **Next 1–2 months:** real, consented requests and real user tests; regular reviewed word-list rounds; a backup AI provider outside Google.
2. **3–6 months:** Devanagari Hindi, contradiction detection, count ranges, more project types (video, photography, events, interiors), saved question wording per freelancer (browser only).
3. **Later, if users ask:** shareable brief links without accounts, cleaning of WhatsApp/email pastes, a quote builder from the confirmed brief.

Not planned: accounts, a database, storing client text, sending messages for the user. Full roadmap: `docs/ROADMAP.md`.

## 8. AI and tool disclosure

- **Claude Code** (Anthropic, Claude Opus 5.5) was used as a coding assistant throughout: code, tests, docs, the synthetic and simulated test requests, and the simulated walkthroughs. All work was directed and reviewed by me.
- **At runtime:** Google Gemini free tier (`gemini-3.5-flash-lite`, backup `gemini-3.1-flash-lite`). No paid AI.
- Scaffolded with `create-next-app`. Libraries and licences: `docs/DISCLOSURES.md`.
