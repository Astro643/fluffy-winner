// Saved Console conversations: the pure part (no database import, so it stays testable).

export const MAX_CHAT_MESSAGES = 200
const MAX_TEXT = 12_000

export interface SavedMessage {
  role: "user" | "assistant"
  text: string
  ts?: number
  started?: boolean
  // The run this reply started, and the run this reply is the answer of. Together they let a reopened
  // conversation fetch an answer that had not arrived when it was last saved.
  runId?: string
  answerFor?: string
}

export const validChatId = (id: unknown): id is string => typeof id === "string" && /^chat_[A-Za-z0-9-]{8,59}$/.test(id)

// Keeps only the known fields, within size limits. Anything malformed is dropped.
export function cleanMessages(raw: unknown): SavedMessage[] {
  if (!Array.isArray(raw)) return []
  const out: SavedMessage[] = []
  for (const entry of raw.slice(-MAX_CHAT_MESSAGES)) {
    const m = entry as Record<string, unknown> | null
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.text !== "string") continue
    const message: SavedMessage = { role: m.role, text: m.text.replace(/\u0000/g, "").slice(0, MAX_TEXT) }
    if (typeof m.ts === "number" && Number.isFinite(m.ts)) message.ts = m.ts
    if (m.started === true) message.started = true
    if (typeof m.runId === "string" && m.runId.length <= 64) message.runId = m.runId
    if (typeof m.answerFor === "string" && m.answerFor.length <= 64) message.answerFor = m.answerFor
    out.push(message)
  }
  return out
}
