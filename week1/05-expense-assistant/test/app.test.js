/**
 * HTTP-layer tests with stub agents. Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage } from "langchain";
import { createApp } from "../src/app.js";

const stub = (text) => {
  const calls = [];
  return { calls, invoke: async (i) => (calls.push(i), { messages: [new AIMessage(text)] }) };
};

async function withServer(deps, fn) {
  const server = createApp({ log: () => {}, ...deps }).listen(0);
  await new Promise((r) => server.once("listening", r));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

const post = (base, body) =>
  fetch(`${base}/expenses/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("uses the read-only agent by default", async () => {
  const agent = stub("read");
  const writeAgent = stub("write");
  await withServer({ agent, writeAgent }, async (base) => {
    const res = await post(base, { prompt: "Add INR 500 for food" });
    assert.deepEqual(await res.json(), { response: "read" });
    const res2 = await post(base, { prompt: "Add INR 500 for food", allowChanges: false });
    assert.deepEqual(await res2.json(), { response: "read" });
  });
  assert.equal(writeAgent.calls.length, 0);
});

test("uses the write agent only when allowChanges is exactly true", async () => {
  const agent = stub("read");
  const writeAgent = stub("write");
  await withServer({ agent, writeAgent }, async (base) => {
    assert.deepEqual(await (await post(base, { prompt: "Add INR 500 for food", allowChanges: true })).json(), { response: "write" });
    assert.equal((await post(base, { prompt: "x", allowChanges: "true" })).status, 400);
  });
  assert.equal(writeAgent.calls.length, 1);
});

test("400 for invalid prompts, 502 for failures", async () => {
  await withServer({ agent: stub("x") }, async (base) => {
    for (const body of [{}, { prompt: "" }, { prompt: " " }, { prompt: [] }]) {
      assert.equal((await post(base, body)).status, 400);
    }
  });
  await withServer({ agent: { invoke: async () => { throw new Error("x"); } } }, async (base) => {
    assert.equal((await post(base, { prompt: "hi" })).status, 502);
  });
  await withServer({ agent: stub("") }, async (base) => {
    assert.equal((await post(base, { prompt: "hi" })).status, 502);
  });
});
