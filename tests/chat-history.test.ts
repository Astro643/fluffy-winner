import * as assert from "remix/assert"
import { describe, it } from "remix/test"
import { cleanMessages, MAX_CHAT_MESSAGES, validChatId } from "../app/lib/chat-history.ts"

describe("saved conversations", () => {
  it("keeps known fields and drops the rest", () => {
    assert.deepEqual(cleanMessages([{ role: "user", text: "hi", ts: 1, extra: "x" }, { role: "system", text: "no" }, null]), [
      { role: "user", text: "hi", ts: 1 },
    ])
  })

  it("caps how many messages are kept, newest last", () => {
    const many = Array.from({ length: MAX_CHAT_MESSAGES + 5 }, (_, i) => ({ role: "user", text: String(i) }))
    const kept = cleanMessages(many)
    assert.equal(kept.length, MAX_CHAT_MESSAGES)
    assert.equal(kept[0]?.text, "5")
  })

  it("only accepts chat ids", () => {
    assert.equal(validChatId("chat_0123456789ab"), true)
    assert.equal(validChatId("run-1"), false)
  })
})
