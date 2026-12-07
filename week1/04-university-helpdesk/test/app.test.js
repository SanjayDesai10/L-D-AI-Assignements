/**
 * HTTP-layer tests with a stub agent. Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, HumanMessage, ToolMessage } from "langchain";
import { createApp } from "../src/app.js";

async function withServer(agent, fn) {
  const logs = [];
  const server = createApp({ agent, log: (l) => logs.push(l) }).listen(0);
  await new Promise((r) => server.once("listening", r));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`, logs);
  } finally {
    server.close();
  }
}

const post = (base, body) =>
  fetch(`${base}/helpdesk/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const stub = (impl) => {
  const calls = [];
  return { calls, invoke: async (i) => (calls.push(i), impl()) };
};

test("returns final text only and logs the tool execution", async () => {
  const messages = [
    new HumanMessage("Is 70% attendance enough?"),
    new AIMessage({ content: "", tool_calls: [{ id: "a", name: "get_university_information", args: { topic: "attendance" } }] }),
    new ToolMessage({ content: '{"found":true}', tool_call_id: "a", name: "get_university_information" }),
    new AIMessage("No — the minimum is 75%."),
  ];
  await withServer(stub(() => ({ messages })), async (base, logs) => {
    const res = await post(base, { prompt: "Is 70% attendance enough?" });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: "No — the minimum is 75%." });
    assert.ok(logs.some((l) => l.includes('get_university_information {"topic":"attendance"}')));
  });
});

test("400 for invalid prompts, without calling the agent", async () => {
  const agent = stub(() => ({ messages: [new AIMessage("x")] }));
  await withServer(agent, async (base) => {
    for (const body of [{}, { prompt: "" }, { prompt: "  " }, { prompt: 5 }, { prompt: "x".repeat(2001) }]) {
      assert.equal((await post(base, body)).status, 400);
    }
  });
  assert.equal(agent.calls.length, 0);
});

test("502 on agent failure or empty answer", async () => {
  await withServer(stub(() => { throw new Error("x"); }), async (base) => {
    assert.equal((await post(base, { prompt: "hi" })).status, 502);
  });
  await withServer(stub(() => ({ messages: [new AIMessage("")] })), async (base) => {
    assert.equal((await post(base, { prompt: "hi" })).status, 502);
  });
});
