// Deterministic error recovery: tool failures come back as text, and the model used to have to
// improvise what to do next — sometimes retrying a permissions error forever, sometimes giving up on a
// transient rate limit. This maps the known failure shapes onto four recovery actions so the runner can
// auto-retry safe transient failures once and tell the model exactly what kind of failure it is looking at.
//
// Order matters: the first matching class wins, so specific patterns (permissions, bad arguments) are
// checked before the broad transient bucket.

export type RecoveryKind = "transient" | "permission" | "invalid" | "missing" | "unavailable"

export interface Recovery {
  kind: RecoveryKind
  // Safe to retry the exact same call once without asking the model (only ever applied to read-only tools).
  autoRetry: boolean
  // One-line directive appended to the tool output so the model knows how to proceed.
  hint: string
}

const RULES: { kind: RecoveryKind; autoRetry: boolean; hint: string; pattern: RegExp }[] = [
  {
    kind: "permission",
    autoRetry: false,
    hint: "[System: this failed on permissions or access — tell the user exactly what access is needed; do not retry the same call.]",
    pattern: /permission|forbidden|\b403\b|missing access|not authorized|insufficient|lack(s|ing)? .{0,20}(scope|access|permission)/i,
  },
  {
    kind: "invalid",
    autoRetry: false,
    hint: "[System: the arguments were rejected — fix them and call again with corrected values; do not repeat the same arguments.]",
    pattern: /invalid|required|must be|expected .{0,20}(argument|parameter|string|number|object)|\b400\b|bad request|validation|missing (required )?(argument|parameter|field)/i,
  },
  {
    kind: "unavailable",
    autoRetry: false,
    hint: "[System: this tool is not available or not configured — do not retry it; use another approach or report the blocker.]",
    pattern: /not configured|api key|missing .{0,20}key|unauthorized|\b401\b|unknown tool|does not exist|not available/i,
  },
  {
    kind: "missing",
    autoRetry: false,
    hint: "[System: the target does not exist — check names and ids before trying anything else; do not repeat this call.]",
    pattern: /\b404\b|not found|no such|does not exist|unknown (channel|role|member|user|server|app)/i,
  },
  {
    kind: "transient",
    autoRetry: true,
    hint: "[System: transient failure (rate limit, timeout or upstream error) — one retry is reasonable; if it fails again, move on.]",
    pattern: /rate.?limit|\b429\b|timed?\s?out|timeout|econn|econnreset|socket|temporar|try again|\b50[0234]\b|unavailable|overloaded|upstream/i,
  },
]

// Classifies a failed tool result. Returns null for failures that fit no known shape — the model gets
// the raw output and decides, exactly as before.
export function classifyToolError(output: string): Recovery | null {
  if (!output) return null
  for (const rule of RULES) {
    if (rule.pattern.test(output)) {
      return { kind: rule.kind, autoRetry: rule.autoRetry, hint: rule.hint }
    }
  }
  return null
}
