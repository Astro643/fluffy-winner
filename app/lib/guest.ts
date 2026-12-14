// Guests: people who have not signed in can chat with Search for a handful of messages. Everything here is pure (no
// database, no SDK) so it stays testable; the counter itself lives in `guestHit` in db.ts.
import { createHmac, randomUUID } from "node:crypto"

/** Free Search messages per guest per 24 hours. */
export const GUEST_MESSAGES = 5
/** A guest who accepted cookies is counted per browser; this caps everyone behind one network address instead. */
export const GUEST_NETWORK_MESSAGES = 30
export const GUEST_COOKIE = "ctl_guest"
export const GUEST_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

const ID = /^[0-9a-f]{32}$/

export function newGuestId(): string {
  return randomUUID().replace(/-/g, "")
}

/** The guest id from a Cookie header, or "" when there is none or it is malformed. */
export function readGuestCookie(header: string | null): string {
  if (!header) return ""
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=")
    if (name === GUEST_COOKIE) {
      const value = rest.join("=").trim()
      return ID.test(value) ? value : ""
    }
  }
  return ""
}

/** Set-Cookie value: a random id only (no personal data), HttpOnly, first-party, 30 days. */
export function guestCookie(id: string, secure: boolean): string {
  return `${GUEST_COOKIE}=${id}; Path=/; Max-Age=${GUEST_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`
}

/** Set-Cookie value that removes the guest cookie (the person rejected cookies). */
export function clearGuestCookie(secure: boolean): string {
  return `${GUEST_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`
}

/** Counter keys are keyed hashes, so the table never holds a raw address or a raw cookie id.
 *  "net" counts every guest message from an address (the shared cap); "rej" counts only the messages of guests who
 *  rejected cookies, so that pool is not drained by cookie-accepting guests on the same address. */
export function guestKey(secret: string, kind: "id" | "net" | "rej", value: string): string {
  return `${kind}:` + createHmac("sha256", secret).update(`guest:${kind}:${value}`).digest("hex")
}

export interface GuestCounts {
  /** Messages counted for this guest's own key (cookie id, or the network address when cookies were rejected). */
  own: number
  /** Messages counted for the network address, or null when the guest's own key already is the network key. */
  network: number | null
}

export interface GuestVerdict {
  allowed: boolean
  used: number
  limit: number
  remaining: number
}

export function guestVerdict(counts: GuestCounts): GuestVerdict {
  const used = Math.min(counts.own, GUEST_MESSAGES)
  const overNetwork = counts.network !== null && counts.network > GUEST_NETWORK_MESSAGES
  const allowed = counts.own <= GUEST_MESSAGES && !overNetwork
  return { allowed, used, limit: GUEST_MESSAGES, remaining: allowed ? GUEST_MESSAGES - counts.own : 0 }
}
