/**
 * Offline tests: the agent is replaced by a stub. Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage, HumanMessage, ToolMessage } from "langchain";
import { createApp } from "../src/app.js";
import { buildUserMessage, normalizeProfile, validateProfile } from "../src/profile.js";
import { finalAnswer } from "../src/agentUtils.js";

async function withServer(agent, fn) {
  const logs = [];
  const server = createApp({ agent, log: (l) => logs.push(l) }).listen(0);
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base, logs);
  } finally {
    server.close();
  }
}

const post = (base, body) =>
  fetch(`${base}/career/analyze`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const valid = { targetRole: "Backend Developer", currentSkills: ["JavaScript", "Node.js"], experienceLevel: "Fresher", location: "India" };

const trace = (answer) => [
  new HumanMessage("profile"),
  new AIMessage({ content: "", tool_calls: [{ id: "1", name: "tavily_search", args: { query: "backend developer india" } }] }),
  new ToolMessage({ content: '{"results":[{"url":"https://example.com/job"}]}', tool_call_id: "1", name: "tavily_search" }),
  new AIMessage(answer),
];

const stubAgent = (impl) => {
  const calls = [];
  return { calls, invoke: async (input) => (calls.push(input), impl()) };
};

test("returns only the final agent text and logs the tool trace", async () => {
  const agent = stubAgent(() => ({ messages: trace("1. Current market requirements ...") }));
  await withServer(agent, async (base, logs) => {
    const res = await post(base, valid);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: "1. Current market requirements ..." });
    assert.ok(logs.some((l) => l.includes("tool requested: tavily_search")));
  });
  assert.ok(agent.calls[0].messages[0].content.includes('"targetRole": "Backend Developer"'));
});

test("rejects invalid profiles with 400 and never calls the agent", async () => {
  const agent = stubAgent(() => ({ messages: trace("x") }));
  await withServer(agent, async (base) => {
    for (const body of [
      { ...valid, targetRole: "" },
      { ...valid, targetRole: undefined },
      { ...valid, currentSkills: "JavaScript" },
      { ...valid, currentSkills: ["JS", 5] },
      { ...valid, currentSkills: ["JS", "  "] },
      { ...valid, location: 7 },
      { ...valid, weeksAvailable: 0 },
      { ...valid, weeksAvailable: 2.5 },
      { ...valid, weeksAvailable: "6" },
    ]) {
      assert.equal((await post(base, body)).status, 400, JSON.stringify(body));
    }
  });
  assert.equal(agent.calls.length, 0);
});

test("accepts an empty skills array", async () => {
  const agent = stubAgent(() => ({ messages: trace("beginner plan") }));
  await withServer(agent, async (base) => {
    assert.equal((await post(base, { ...valid, currentSkills: [] })).status, 200);
  });
  assert.ok(agent.calls[0].messages[0].content.includes("complete beginner"));
});

test("returns 502 when the agent or search fails, or the answer is empty", async () => {
  await withServer(stubAgent(() => { throw new Error("Tavily 401"); }), async (base) => {
    const res = await post(base, valid);
    assert.equal(res.status, 502);
    assert.match((await res.json()).error, /search failed/);
  });
  await withServer(stubAgent(() => ({ messages: trace("") })), async (base) => {
    assert.equal((await post(base, valid)).status, 502);
  });
});

test("profile helpers: weeksAvailable bonus, dedupe, defaults", () => {
  assert.equal(validateProfile(valid), null);
  assert.equal(validateProfile({ ...valid, weeksAvailable: 8 }), null);
  const p = normalizeProfile({ ...valid, currentSkills: [" JavaScript ", "javascript", "Node.js"] });
  assert.deepEqual(p.currentSkills, ["JavaScript", "Node.js"]);
  assert.equal(p.weeksAvailable, 4);
  assert.match(buildUserMessage(p, "2026-01-01"), /exactly 4 weeks\./);
  assert.match(buildUserMessage({ ...p, weeksAvailable: 8 }, "2026-01-01"), /exactly 8 weeks \(the student's available time\)/);
});

test("finalAnswer ignores a trailing tool request", () => {
  assert.equal(finalAnswer([new AIMessage({ content: "", tool_calls: [{ id: "1", name: "t", args: {} }] })]), "");
  assert.equal(finalAnswer([]), "");
});
