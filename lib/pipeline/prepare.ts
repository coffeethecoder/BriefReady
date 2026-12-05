import type { Span } from "@/lib/types";

export const MIN_CHARS = 20;
export const DEFAULT_MAX_CHARS = 10000;

export interface Sentence extends Span {
  text: string;
}

/**
 * Normalised text plus, for each normalised char, the [start, end) of the displayText
 * code point it came from, so a match in `text` maps back to a Span in displayText.
 */
export interface Normalised {
  text: string;
  starts: number[];
  ends: number[];
}

const CHAR_MAP: Record<string, string> = {
  "‘": "'",
  "’": "'",
  "“": '"',
  "”": '"',
  "–": "-",
  "—": "-",
};

/**
 * Spec §7.1: NFKC, lowercase, curly quotes → straight, en/em dash → "-", "…" → "..." (via NFKC),
 * whitespace runs → one space.
 * ponytail: NFKC runs per code point, so a decomposed "e + ◌́" won't match a composed "é".
 * Normalise the whole string first (and rebuild the map) if that shows up in the eval.
 */
export function normalise(input: string): Normalised {
  let text = "";
  const starts: number[] = [];
  const ends: number[] = [];
  let i = 0;
  for (const cp of input) {
    const end = i + cp.length;
    for (const ch of cp.normalize("NFKC").toLowerCase()) {
      const out = /\s/.test(ch) ? " " : (CHAR_MAP[ch] ?? ch);
      if (out === " " && text.endsWith(" ")) continue;
      text += out;
      // One map entry per UTF-16 unit, since indexOf/slice count units, not code points.
      for (let k = 0; k < out.length; k++) {
        starts.push(i);
        ends.push(end);
      }
    }
    i = end;
  }
  return { text, starts, ends };
}

/** Map a [start, end) range in normalised text back to a Span in the original text. */
export function toSpan(n: Normalised, start: number, end: number): Span {
  return { start: n.starts[start], end: n.ends[end - 1] };
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(\+?\d[\d\s-]{8,}\d)/g;

export function maskContacts(text: string): string {
  return text
    .replace(EMAIL, "[email]")
    .replace(PHONE, (m) => (m.replace(/\D/g, "").length >= 10 ? "[phone]" : m));
}

/** Split after a run of . ? ! followed by whitespace or end, and at newlines. Offsets are exact. */
export function splitSentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  const re = /[.?!]+(?=\s|$)|\n/g;
  let from = 0;
  const push = (to: number) => {
    const raw = text.slice(from, to);
    const start = from + (raw.length - raw.trimStart().length);
    const end = to - (raw.length - raw.trimEnd().length);
    if (end > start) out.push({ text: text.slice(start, end), start, end });
  };
  for (const m of text.matchAll(re)) {
    const to = m.index + (m[0] === "\n" ? 0 : m[0].length);
    push(to);
    from = m.index + m[0].length;
  }
  push(text.length);
  return out;
}

export type PrepareResult =
  | { ok: true; displayText: string; masked: boolean; sentences: Sentence[] }
  | { ok: false; error: "too_short" | "too_long" };

export function prepare(
  input: string,
  { mask = false, maxChars = DEFAULT_MAX_CHARS }: { mask?: boolean; maxChars?: number } = {},
): PrepareResult {
  const trimmed = input.trim();
  if (trimmed.length < MIN_CHARS) return { ok: false, error: "too_short" };
  if (trimmed.length > maxChars) return { ok: false, error: "too_long" };
  const displayText = mask ? maskContacts(trimmed) : trimmed;
  return { ok: true, displayText, masked: mask, sentences: splitSentences(displayText) };
}
