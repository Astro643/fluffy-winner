import * as assert from "remix/assert"
import { describe, it } from "remix/test"

import {
  GUEST_COOKIE,
  GUEST_MESSAGES,
  GUEST_NETWORK_MESSAGES,
  clearGuestCookie,
  guestCookie,
  guestKey,
  guestVerdict,
  newGuestId,
  readGuestCookie,
} from "../app/lib/guest.ts"

describe("guest Search limits", () => {
  it("allows the first five messages and then stops", () => {
    for (let n = 1; n <= GUEST_MESSAGES; n++) {
      const v = guestVerdict({ own: n, network: null })
      assert.equal(v.allowed, true)
      assert.equal(v.remaining, GUEST_MESSAGES - n)
    }
    const over = guestVerdict({ own: GUEST_MESSAGES + 1, network: null })
    assert.equal(over.allowed, false)
    assert.equal(over.remaining, 0)
    assert.equal(over.used, GUEST_MESSAGES)
  })
  it("also caps everyone behind one network when a cookie was accepted", () => {
    assert.equal(guestVerdict({ own: 1, network: GUEST_NETWORK_MESSAGES }).allowed, true)
    assert.equal(guestVerdict({ own: 1, network: GUEST_NETWORK_MESSAGES + 1 }).allowed, false)
  })
})

describe("guest cookie and keys", () => {
  it("reads only a well-formed id", () => {
    const id = newGuestId()
    assert.equal(readGuestCookie(`a=1; ${GUEST_COOKIE}=${id}; b=2`), id)
    assert.equal(readGuestCookie(`${GUEST_COOKIE}=not-an-id`), "")
    assert.equal(readGuestCookie(null), "")
  })
  it("sets an HttpOnly first-party cookie and can clear it", () => {
    const id = newGuestId()
    assert.ok(guestCookie(id, true).includes("HttpOnly"))
    assert.ok(guestCookie(id, true).includes("Secure"))
    assert.ok(!guestCookie(id, false).includes("Secure"))
    assert.ok(clearGuestCookie(false).includes("Max-Age=0"))
  })
  it("never stores the raw value in a counter key", () => {
    const key = guestKey("secret", "net", "203.0.113.9")
    assert.ok(!key.includes("203.0.113.9"))
    assert.notEqual(key, guestKey("secret", "id", "203.0.113.9"))
    // Rejected-cookie guests get their own per-address pool, separate from the shared network cap.
    assert.notEqual(key, guestKey("secret", "rej", "203.0.113.9"))
  })
})
