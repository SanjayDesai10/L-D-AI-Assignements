/**
 * Tests the plain lookup and the LangChain tool directly — before any AI is involved.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { getUniversityInformation } from "../src/lookup.js";
import { universityInfoTool } from "../src/tools.js";

test("finds every starter topic", () => {
  for (const [topic, snippet] of [
    ["attendance", "75%"],
    ["examination", "December 15"],
    ["fees", "December 5"],
    ["library", "8 AM to 10 PM"],
    ["assignments", "10% per day"],
    ["scholarship", "CGPA above 9"],
  ]) {
    const r = getUniversityInformation(topic);
    assert.equal(r.found, true, topic);
    assert.ok(r.information.includes(snippet), topic);
  }
});

test("normalizes case, whitespace and common aliases", () => {
  assert.equal(getUniversityInformation("  LIBRARY ").topic, "library");
  assert.equal(getUniversityInformation("Exams").topic, "examination");
  assert.equal(getUniversityInformation("fee").topic, "fees");
  assert.equal(getUniversityInformation("late   submission").topic, "assignments");
});

test("unknown topic returns a not-found result", () => {
  const r = getUniversityInformation("hostel wifi password");
  assert.equal(r.found, false);
  assert.ok(r.availableTopics.includes("library"));
});

test("tool.invoke returns JSON for valid and unknown topics", async () => {
  assert.equal(JSON.parse(await universityInfoTool.invoke({ topic: "fees" })).found, true);
  assert.equal(JSON.parse(await universityInfoTool.invoke({ topic: "hostel" })).found, false);
});

test("tool.invoke rejects invalid argument types via the Zod schema", async () => {
  await assert.rejects(universityInfoTool.invoke({ topic: 42 }));
  await assert.rejects(universityInfoTool.invoke({}));
  await assert.rejects(universityInfoTool.invoke({ topic: "   " }));
});

test("tool metadata is what the LLM sees", () => {
  assert.equal(universityInfoTool.name, "get_university_information");
  assert.match(universityInfoTool.description, /attendance/);
});
