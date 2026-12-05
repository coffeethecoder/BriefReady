/**
 * H5: request text is never logged. Only these fields can be logged; anything else passed in
 * (even by mistake, e.g. via a spread) is dropped at runtime.
 */
export interface LogEntry {
  route: string;
  ms?: number;
  status?: number;
  mode?: "full" | "rules_only";
  itemCount?: number;
  errorCode?: string;
}

const ALLOWED = ["route", "ms", "status", "mode", "itemCount", "errorCode"] as const;

export function log(entry: LogEntry): void {
  const safe: Record<string, unknown> = {};
  for (const k of ALLOWED) if (entry[k] !== undefined) safe[k] = entry[k];
  console.log(JSON.stringify(safe));
}
