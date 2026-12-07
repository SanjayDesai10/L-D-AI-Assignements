/**
 * Offline tests: the chat model is replaced by a stub. Run: npm test
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage } from "langchain";
import { createApp, enforceScoreBand, messageText } from "../src/app.js";

async function withServer(llm, fn) {
  const server = createApp({ llm, log: () => {} }).listen(0);
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

const post = (base, body) =>
  fetch(`${base}/interview/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const valid = {
  topic: "JavaScript",
  difficulty: "beginner",
  question: "What is a closure in JavaScript?",
  candidateAnswer: "A closure is when a function is inside another function.",
};

const stub = (reply) => {
  const calls = [];
  return { calls, invoke: async (messages) => (calls.push(messages), typeof reply === "function" ? reply() : reply) };
};

test("returns 200 with the final text only", async () => {
  const llm = stub(new AIMessage("Score: 4/10\nVerdict: Partially correct"));
  await withServer(llm, async (base) => {
    const res = await post(base, valid);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { response: "Score: 4/10\nVerdict: Partially correct" });
  });
  const [[sysRole], [humanRole, human]] = llm.calls[0];
  assert.equal(sysRole, "system");
  assert.equal(humanRole, "human");
  assert.ok(human.includes(JSON.stringify(valid.candidateAnswer)));
});

test("passes the optional reference answer (bonus)", async () => {
  const llm = stub(new AIMessage("ok"));
  await withServer(llm, async (base) => {
    assert.equal((await post(base, { ...valid, referenceAnswer: "Lexical scope retained." })).status, 200);
  });
  assert.ok(llm.calls[0][1][1].includes("referenceAnswer"));
});

test("rejects invalid input with 400 without calling the model", async () => {
  const llm = stub(new AIMessage("x"));
  await withServer(llm, async (base) => {
    for (const body of [
      { ...valid, candidateAnswer: "" },
      { ...valid, candidateAnswer: "   " },
      { ...valid, topic: undefined },
      { ...valid, difficulty: 3 },
      { ...valid, question: "" },
      { ...valid, referenceAnswer: "" },
      { ...valid, referenceAnswer: 5 },
    ]) {
      assert.equal((await post(base, body)).status, 400, JSON.stringify(body));
    }
  });
  assert.equal(llm.calls.length, 0);
});

test("returns 502 on model failure or empty text", async () => {
  await withServer(stub(() => { throw new Error("down"); }), async (base) => {
    assert.equal((await post(base, valid)).status, 502);
  });
  await withServer(stub(new AIMessage("")), async (base) => {
    assert.equal((await post(base, valid)).status, 502);
  });
});

test("enforceScoreBand clamps the score into the verdict's band", () => {
  const fix = (t) => enforceScoreBand(t);
  assert.equal(fix("Score: 0/10\nVerdict: Incorrect\nStrengths: x").text, "Score: 1/10\nVerdict: Incorrect\nStrengths: x");
  assert.deepEqual(fix("Score: 0/10\nVerdict: Incorrect").adjusted, { from: 0, to: 1, verdict: "incorrect" });
  assert.equal(fix("Score: 10/10\nVerdict: Partially correct").text, "Score: 5/10\nVerdict: Partially correct");
  assert.equal(fix("Score: 2/10\nVerdict: Mostly correct").text, "Score: 6/10\nVerdict: Mostly correct");
  // consistent, unknown verdict, or unparsable -> unchanged
  for (const t of ["Score: 4/10\nVerdict: Partially correct", "Score: 4/10\nVerdict: Great", "no format here"]) {
    assert.deepEqual(fix(t), { text: t, adjusted: null });
  }
});

test("app returns the band-corrected score", async () => {
  await withServer(stub(new AIMessage("Score: 0/10\nVerdict: Incorrect")), async (base) => {
    assert.deepEqual(await (await post(base, valid)).json(), { response: "Score: 1/10\nVerdict: Incorrect" });
  });
});

test("messageText handles string and array content", () => {
  assert.equal(messageText(new AIMessage({ content: [{ type: "text", text: "a" }, { type: "text", text: "b" }] })), "ab");
  assert.equal(messageText({ content: "plain" }), "plain");
  assert.equal(messageText(undefined), "");
});
