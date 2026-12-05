// `npm run eval` (spec §13). Runs analyze() on every testset/requests/*.json, prints a metrics
// table and writes eval/results/<date>-<gitsha>.json. Uses the free model if LLM_API_KEY and
// LLM_MODEL are set (in the env or .env.local), otherwise measures the rules-only pipeline.
// ponytail: runs inside Vitest only to reuse its "@/" alias; no extra TS runner dependency.
import { execSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "vitest";
import { modelFromEnv } from "@/lib/llm/client";
import { analyze } from "@/lib/pipeline";
import { normalise, toSpan } from "@/lib/pipeline/prepare";
import type { ProjectType, ReviewItem, Span } from "@/lib/types";

type GoldRef = { decisionKey: string; quoteContains: string };
interface Case {
  id: string;
  source: string;
  text: string;
  projectType: ProjectType;
  gold: { confirmed: GoldRef[]; unclear: GoldRef[]; missing: string[] };
}

const NOW = new Date("2026-12-05T10:00:00+05:30"); // fixed, so relative dates are stable
const overlaps = (a: Span, b: Span) => a.start < b.end && b.start < a.end;
const pct = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : 100);

/** Where a gold quote sits in the display text (same normalisation as verify). */
function locate(displayText: string, quote: string): Span | null {
  const n = normalise(displayText);
  const at = n.text.indexOf(normalise(quote).text);
  return at < 0 ? null : toSpan(n, at, at + normalise(quote).text.length);
}

test("eval", async () => {
  try {
    process.loadEnvFile(".env.local");
  } catch {} // optional
  const propose = modelFromEnv();
  const delayMs = propose ? Number(process.env.EVAL_DELAY_MS) || 3000 : 0; // free-tier limits
  const files = readdirSync("testset/requests")
    .filter((f) => f.endsWith(".json"))
    .sort();
  const t = {
    quotes: 0,
    quotesOk: 0,
    unclear: 0,
    unclearFound: 0,
    falseConfirmed: 0,
    confirmed: 0,
    confirmedFound: 0,
    missing: 0,
    missingFound: 0,
    falseMissing: 0,
    typeOk: 0,
  };
  const invented: { id: string; statement: string; quote: string | null }[] = [];
  const cases: unknown[] = [];
  const latencies: number[] = [];

  for (const [i, file] of files.entries()) {
    if (i && delayMs) await new Promise((r) => setTimeout(r, delayMs));
    const c = JSON.parse(readFileSync(`testset/requests/${file}`, "utf8")) as Case;
    const started = Date.now();
    const out = await analyze(c.text, { propose, now: NOW });
    latencies.push(Date.now() - started);
    if (!out.ok) throw new Error(`${c.id}: ${out.error}`);
    const r = out.result;
    const items = r.items.filter((x) => !x.dismissed);
    const at = (g: GoldRef) => {
      const s = locate(r.displayText, g.quoteContains);
      if (!s) throw new Error(`${c.id}: gold quote not in text: ${g.quoteContains}`);
      return s;
    };
    const near = (s: Span) =>
      items.filter((x) => x.span && x.label !== "missing" && overlaps(x.span, s));

    // Quote verification: every confirmed/unclear item's quote is in the text.
    const normText = normalise(r.displayText).text;
    for (const x of items.filter((x) => x.label !== "missing")) {
      t.quotes++;
      if (x.quote && normText.includes(normalise(x.quote).text)) t.quotesOk++;
    }

    const misses: string[] = [];
    for (const g of c.gold.unclear) {
      const hit = near(at(g));
      t.unclear++;
      if (hit.some((x) => x.label === "unclear")) t.unclearFound++;
      else {
        misses.push(`unclear: ${g.quoteContains}`);
        if (hit.some((x) => x.label === "confirmed")) t.falseConfirmed++;
      }
    }
    for (const g of c.gold.confirmed) {
      t.confirmed++;
      if (near(at(g)).some((x) => x.label === "confirmed")) t.confirmedFound++;
      else misses.push(`confirmed: ${g.quoteContains}`);
    }
    const missingKeys = new Set(
      items.filter((x) => x.label === "missing").map((x) => x.decisionKey),
    );
    for (const k of c.gold.missing) {
      t.missing++;
      if (missingKeys.has(k)) t.missingFound++;
      else misses.push(`missing: ${k}`);
    }
    const statedKeys = new Set([...c.gold.confirmed, ...c.gold.unclear].map((g) => g.decisionKey));
    const falseMissing = [...missingKeys].filter((k) => statedKeys.has(k));
    t.falseMissing += falseMissing.length;
    if (r.projectType === c.projectType) t.typeOk++;

    // Invented-fact candidates: confirmed items matching no gold confirmed/unclear span (manual review).
    const goldSpans = [...c.gold.confirmed, ...c.gold.unclear].map(at);
    const candidates = items.filter(
      (x: ReviewItem) =>
        x.label === "confirmed" && !goldSpans.some((s) => x.span && overlaps(x.span, s)),
    );
    for (const x of candidates) invented.push({ id: c.id, statement: x.statement, quote: x.quote });

    cases.push({
      id: c.id,
      mode: r.mode,
      projectType: { expected: c.projectType, got: r.projectType },
      ms: latencies.at(-1),
      misses,
      falseMissing,
      items: items.map(({ label, decisionKey, quote, source }) => ({
        label,
        decisionKey,
        quote,
        source,
      })),
    });
  }

  latencies.sort((a, b) => a - b);
  const p95 = latencies[Math.min(latencies.length - 1, Math.ceil(0.95 * latencies.length) - 1)];
  const metrics = {
    quoteVerificationRate: pct(t.quotesOk, t.quotes),
    inventedFactCandidates: invented.length,
    missingDecisionRecall: pct(t.missingFound, t.missing),
    unclearRecall: pct(t.unclearFound, t.unclear),
    falseConfirmed: pct(t.falseConfirmed, t.unclear),
    confirmedRecall: pct(t.confirmedFound, t.confirmed),
    falseMissing: t.falseMissing,
    projectTypeAccuracy: pct(t.typeOk, files.length),
    latencyP95Ms: p95,
  };
  const sha = execSync("git rev-parse --short HEAD").toString().trim();
  const date = new Date().toISOString().slice(0, 10);
  const mode = propose ? `full (${process.env.LLM_MODEL})` : "rules_only";
  mkdirSync("eval/results", { recursive: true });
  const path = `eval/results/${date}-${sha}${propose ? "-full" : "-rules"}.json`;
  writeFileSync(
    path,
    JSON.stringify({ date, sha, mode, requests: files.length, metrics, invented, cases }, null, 2) +
      "\n",
  );

  const rows: [string, string, string][] = [
    ["Quote verification rate", `${metrics.quoteVerificationRate}%`, "100%"],
    [
      "Invented-fact candidates (review)",
      `${invented.length} in ${files.length}`,
      "≤ 1 per 10 after review",
    ],
    ["Missing-decision recall", `${metrics.missingDecisionRecall}%`, "≥ 70%"],
    ["Unclear recall", `${metrics.unclearRecall}%`, "≥ 75%"],
    ["False confirmed", `${metrics.falseConfirmed}%`, "≤ 10%"],
    ["Confirmed recall (extra)", `${metrics.confirmedRecall}%`, "—"],
    ["False missing (extra)", String(t.falseMissing), "—"],
    ["Project type accuracy (extra)", `${metrics.projectTypeAccuracy}%`, "—"],
    ["Latency p95", `${p95} ms`, "< 20 s"],
  ];
  console.log(
    `\nBriefReady eval · ${mode} · ${files.length} requests · ${sha}\n` +
      rows.map(([a, b, c]) => `${a.padEnd(36)} ${b.padEnd(14)} target ${c}`).join("\n") +
      `\n\nWritten to ${path}\n`,
  );
});
