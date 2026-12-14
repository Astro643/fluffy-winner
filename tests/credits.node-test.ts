import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { creditCycle, creditExempt, creditGrants, estimatePlanCents, remainingCents } from "../app/lib/credits.ts"

describe("creditGrants", () => {
  it("gives Free $2.50/week + $10/month and Trial $12/week + $50/month", () => {
    assert.deepEqual(creditGrants("free"), { weekly: 250, monthly: 1000 })
    assert.deepEqual(creditGrants("trial"), { weekly: 1200, monthly: 5000 })
    assert.deepEqual(creditGrants(null), { weekly: 250, monthly: 1000 })
    assert.deepEqual(creditGrants("operator"), { weekly: 250, monthly: 1000 })
  })
})

describe("creditExempt", () => {
  it("exempts the operator and missing users only", () => {
    assert.equal(creditExempt("u1", "operator"), true)
    assert.equal(creditExempt(null, "free"), true)
    assert.equal(creditExempt("u1", "free"), false)
    assert.equal(creditExempt("u1", "trial"), false)
  })
})

describe("creditCycle", () => {
  it("returns week and month windows containing now", () => {
    const anchor = new Date("2026-01-15T10:00:00Z")
    const now = new Date("2026-02-20T12:00:00Z")
    const { weekStart, monthStart } = creditCycle(anchor, now)
    assert.ok(weekStart.getTime() <= now.getTime())
    assert.ok(monthStart.getTime() <= now.getTime())
    assert.ok(now.getTime() - weekStart.getTime() < 7 * 24 * 60 * 60 * 1000)
    assert.ok(now.getTime() - monthStart.getTime() < 31 * 24 * 60 * 60 * 1000)
  })

  it("clamps month ends like Postgres intervals (Jan 31 anchor)", () => {
    const anchor = new Date("2026-01-31T00:00:00Z")
    const { monthStart } = creditCycle(anchor, new Date("2026-03-05T00:00:00Z"))
    // Second cycle should start Feb 28 (clamped), third Mar 31 — Mar 5 sits in the Feb-anchored month.
    assert.equal(monthStart.toISOString().slice(0, 10), "2026-02-28")
  })
})

describe("remainingCents", () => {
  it("never shows a negative balance", () => {
    assert.equal(remainingCents(250, 100), 150)
    assert.equal(remainingCents(250, 300), 0)
  })
})

describe("estimatePlanCents", () => {
  it("prices plan + turns + critic plus per-tool costs", () => {
    const est = estimatePlanCents([{ tool: "sandbox_web_search" }, { tool: "sandbox_exec" }], "free")
    assert.equal(est, 2 + 2 * 3 + 1 + 4 + 15)
    assert.ok(estimatePlanCents([], "free") > 0)
  })
})
