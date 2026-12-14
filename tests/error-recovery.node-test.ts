import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { classifyToolError } from "../app/lib/error-recovery.ts"

describe("classifyToolError", () => {
  it("classifies transient failures as auto-retryable", () => {
    const r = classifyToolError("Error: rate limit exceeded, try again in 30s")
    assert.equal(r?.kind, "transient")
    assert.equal(r?.autoRetry, true)
  })

  it("classifies permission failures as ask-user, never auto-retry", () => {
    const r = classifyToolError("Discord API 403: Missing Permissions")
    assert.equal(r?.kind, "permission")
    assert.equal(r?.autoRetry, false)
  })

  it("classifies bad arguments as fix-and-retry", () => {
    const r = classifyToolError("invalid arguments: channel_id is required")
    assert.equal(r?.kind, "invalid")
    assert.equal(r?.autoRetry, false)
  })

  it("classifies missing targets separately from transient errors", () => {
    assert.equal(classifyToolError("404: channel not found")?.kind, "missing")
    assert.equal(classifyToolError("Unknown channel 'general'")?.kind, "missing")
  })

  it("returns null for unrecognized failures", () => {
    assert.equal(classifyToolError("something entirely unexpected happened"), null)
    assert.equal(classifyToolError(""), null)
  })
})
