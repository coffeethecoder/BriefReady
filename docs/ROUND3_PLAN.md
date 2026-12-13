# Round 3 plan

Window: **Thu 11 Dec 23:59 → Sun 14 Dec 23:59 IST** (72 h, no late window). Aim to submit by **Sun 20:00** to keep a 4-hour buffer.

Marking (100): completeness 25 · **three improvements 20** · reliability 20 · usability 20 · docs + roadmap 15.

We deliver exactly the three improvements named in the Round 2 PDF (§5). Anything that turns out to be impossible gets reported in the final PDF with the reason, not quietly dropped.

## Start now: work that depends on other people

These have lead time, so they start on day 1 even though the results are used on days 2–3.

| What                                                                                 | Who                                              | Needed by                 |
| ------------------------------------------------------------------------------------ | ------------------------------------------------ | ------------------------- |
| Collect real client requests (target 40+), with consent, anonymised (template below) | Me (freelance contacts, classmates, communities) | Sat evening               |
| Book 5 user-test sessions with freelancers, 20 min each (script below)               | Me                                               | Sat evening / Sun morning |
| Free OpenRouter key, only if we want a backup provider outside Google (see 1c)       | Me                                               | Fri                       |

## Improvement 1: evidence-locked AI extraction, reliably

Round 2 targets: confirmed recall ≥ 85% with the model, false confirmed ≤ 3%, 100% quote verification, 0 invented facts, fallbacks ≤ 1 in 10 calls, p95 ≤ 5 s.

- **1a. Eval measures variance.** `npm run eval -- --repeat 3` runs each request 3 times and reports the mean, worst run and fallback rate. Without this we can't claim "the same quality every time".
- **1b. Prompt tuning from eval failures.** One change at a time, each logged in DECISIONS.md with before/after numbers. Known first fix: a client's question ("can you write the text?") is Unclear, not Confirmed.
- **1c. Backup model before falling back to rules.** If the first model fails fast (503, invalid reply), try `LLM_FALLBACK_MODEL` with the time left in the same 5 s budget. Default: a second Gemini model on the same key (no new account); optionally an OpenRouter free model for a different provider. Each step is unit-tested with mocked failures.
- **1d. Model status shown honestly.** The review note says whether the result came from the AI, the backup model or rules only.

Done when: the targets are met on the repeated eval, or the gap is reported with numbers.

## Improvement 2: decision-gap detection on real requests, including Hinglish

Round 2 targets: missing-decision recall ≥ 85% and unclear recall ≥ 85% on real requests; false missing ≤ 1 per 10 requests.

- **2a. Real test set.** Each real request is anonymised (names, phones, emails, company names, prices left as written), stored with `source: "real"` and `consent: true`, and given hand-written gold labels. The eval reports real and synthetic requests separately.
- **2b. 20 more synthetic edge cases**, including: very long email threads, only bullets, Hinglish with lakh amounts, two projects in one message, a client's reply pasted by mistake, and a contradiction ("budget 50k… actually 40k").
- **2c. Hinglish and Indian context in the rules.** Time words ("kal tak", "jaldi se jaldi", "agle hafte"); amounts ("2 lakh", "50 hazaar", "1.5L", "₹50k"); more festivals with deadlines (Holi, Eid, Navratri, Ganesh Chaturthi, Onam, Pongal, Christmas, New Year); vague words ("achha sa", "best quality", "simple sa").
- **2d. Fewer false "missing".** Add checklist hints for colours ("brown and cream"), sizes and formats ("A4", "1080×1080"), tone ("trendy", "formal") and the other misses the eval finds.

Done when: the targets are met on the real set, or reported honestly if fewer than 40 real requests come in (the eval reports the actual count).

## Improvement 3: client-ready questions, user-tested, plus the client-reply step

Round 2 targets: users rate "I would send these questions as written" ≥ 4/5; request → sendable questions in under 5 minutes.

- **3a. Client-reply step (new capability).** After the questions, a "Client replied?" box takes the client's answer. BriefReady matches answers to open (Unclear/Missing) items using rules and the model. An item moves to Confirmed only with an exact quote from the reply, checked by the same verifier. Items show "confirmed from client reply" with that quote. The brief and questions update; answered questions disappear. The reply is saved in the browser draft only.
- **3b. 5 timed user tests** (script below): one real request by hand, then with BriefReady. Record time, gaps found, the two ratings and quotes (anonymised) in TESTING.md.
- **3c. Refine the question templates** from the test feedback (wording, order, tone), and re-check the rating with the last 1–2 testers.

Needs your OK first (hard rule 1): rule 1 says quotes must be "found in the request". For 3a it becomes "found in the request or the pasted client reply". Same rule, second source.

## Reliability (20 pts): "a judge will try to break it"

- **Validate saved drafts on load** (Zod). A bad or old-format draft is dropped with a "Your saved draft couldn't be restored" note instead of crashing. Add a page-level error boundary with a "Reset this page" button.
- **Bad input:** whitespace only, pasting more than 10,000 characters (show "cut to 10,000" instead of silently truncating), emoji only, HTML/script text (rendered as text), injection samples. Each one gets an e2e or unit test.
- **Repeated actions:** double-click Analyse, analyse twice, copy twice, Clear twice, refresh while analysing, back/forward between the info screen and the desk.
- **Limits:** the rate-limit message shows a countdown and re-enables Analyse; offline gives a clear retry; the model's daily quota running out falls back to rules quietly (breaker).
- **E2E test 6:** axe scan on the info screen, results and mobile layout, with 0 serious or critical violations (carried over from Round 2).

## Usability (20 pts)

- Run the main journey cold on desktop and mobile, as a judge would, and fix every point where someone could get stuck: the first click after opening the desk, finding Brief/Questions, what "Unclear" means, how to confirm an item.
- Fold in the user-test findings (3b).

## Documentation and roadmap (15 pts)

- README: verified by a fresh clone → `npm install` → `npm run dev` on a clean folder; clear "no login needed" quick start; the three improvements with final numbers.
- New `docs/ROADMAP.md`: what's next after the event (accounts-free sharing, more languages, WhatsApp-style input, per-industry checklists), with what each needs.
- TESTING.md: final eval tables (rules and model, repeated), user-test results, e2e list.
- Final PDF with every required item: link, repo, feature list, architecture, improvements since Round 2 (the three named, each with target vs result), testing details, roadmap.
- Tag `v1.0.0`. No demo video: the Round 3 rules ask for none, so spec task 4.2 is dropped (noted in DECISIONS).

## Schedule (IST)

| When           | Build                                                                                                                                     | People                                                   |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Fri 12 Dec** | Reliability fixes (draft validation, error boundary, input edges); 1a eval repeat; 1c backup model; start 1b tuning                       | Send consent requests for real requests; book user tests |
| **Sat 13 Dec** | 3a client-reply step; 2c Hinglish/amounts/festivals; 2d false-missing hints; 2b edge cases; label real requests as they arrive            | First user tests if the client-reply step is ready       |
| **Sun 14 Dec** | Remaining user tests; 3c template changes; axe test; final repeated evals (rules and model); docs, roadmap, PDF; tag; **submit by 20:00** | —                                                        |

If time runs short, cut polish, never the three commitments. In order: extra edge cases beyond 20 → OpenRouter as a second provider → question-template rewording beyond the test findings.

## Templates

**Consent message for real requests**

> Hi! I'm building BriefReady, a free tool that turns vague client requests into a checked project brief. Could I use one project request you've received (or sent) to test it? I'll remove names, phone numbers, emails and company names, use it only to measure accuracy, and delete it after the event (15 Dec). Reply "yes" and paste or forward the message.

**User-test script (20 min)**

1. Give the participant one real request (not one they wrote).
2. By hand (timed, max 8 min): "Write the questions you'd send this client before quoting."
3. With BriefReady (timed): open the link with no explanation; stop the clock when they have questions ready to send.
4. Ask: "I would send these questions as written" (1–5); "Would you use this for your next request?" (1–5); "Where did you get stuck?"
5. Note gaps found by hand vs with BriefReady. Store anonymised in TESTING.md.
