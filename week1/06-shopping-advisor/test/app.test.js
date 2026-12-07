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
  fetch(`${base}/shopping/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("returns final text only; raw tool output is not exposed", async () => {
  const messages = [
    new HumanMessage("Compare ASUS Vivobook with online prices"),
    new AIMessage({ content: "", tool_calls: [
      { id: "1", name: "search_product", args: { productName: "ASUS Vivobook" } },
      { id: "2", name: "tavily_search", args: { query: "ASUS Vivobook 16GB price India" } },
    ] }),
    new ToolMessage({ content: '{"found":true,"product":{"price":55000}}', tool_call_id: "1", name: "search_product" }),
    new ToolMessage({ content: '{"results":[{"url":"https://example.com"}]}', tool_call_id: "2", name: "tavily_search" }),
    new AIMessage("Our store price: INR 55,000. Online: ..."),
  ];
  await withServer({ invoke: async () => ({ messages }) }, async (base, logs) => {
    const res = await post(base, { prompt: "Compare ASUS Vivobook with online prices" });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, { response: "Our store price: INR 55,000. Online: ..." });
    assert.ok(logs.some((l) => l.includes("tool requested: search_product")));
    assert.ok(logs.some((l) => l.includes("tool requested: tavily_search")));
  });
});

test("400 for invalid prompts; 502 for failures", async () => {
  let calls = 0;
  await withServer({ invoke: async () => (calls++, { messages: [new AIMessage("x")] }) }, async (base) => {
    for (const body of [{}, { prompt: "" }, { prompt: "   " }, { prompt: null }]) {
      assert.equal((await post(base, body)).status, 400);
    }
  });
  assert.equal(calls, 0);
  await withServer({ invoke: async () => { throw new Error("x"); } }, async (base) => {
    assert.equal((await post(base, { prompt: "hi" })).status, 502);
  });
  await withServer({ invoke: async () => ({ messages: [new AIMessage("")] }) }, async (base) => {
    assert.equal((await post(base, { prompt: "hi" })).status, 502);
  });
});
