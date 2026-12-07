/**
 * Provider/model selection logic (no network, no real keys).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { requireKey, resolveModel, resolveProvider } from "../src/env.js";

test("resolveProvider: explicit, inferred and invalid", () => {
  assert.equal(resolveProvider({ LLM_PROVIDER: "OpenRouter" }), "openrouter");
  assert.equal(resolveProvider({ LLM_PROVIDER: "gemini" }), "gemini");
  assert.equal(resolveProvider({ GEMINI_API_KEY: "k" }), "gemini");
  assert.equal(resolveProvider({ OPENROUTER_API_KEY: "k" }), "openrouter");
  assert.equal(resolveProvider({ GEMINI_API_KEY: "k", OPENROUTER_API_KEY: "k" }), "gemini");
  assert.throws(() => resolveProvider({ LLM_PROVIDER: "openai" }), /must be/);
  assert.throws(() => resolveProvider({}), /No model API key/);
});

test("resolveModel adds or strips the google/ prefix", () => {
  assert.equal(resolveModel("gemini", {}), "gemini-3.5-flash-lite");
  assert.equal(resolveModel("openrouter", {}), "google/gemini-3.5-flash-lite");
  assert.equal(resolveModel("openrouter", { GEMINI_MODEL: "google/gemini-3.8-flash" }), "google/gemini-3.8-flash");
  assert.equal(resolveModel("gemini", { GEMINI_MODEL: "google/gemini-3.8-flash" }), "gemini-3.8-flash");
  assert.equal(resolveModel("openrouter", { OPENROUTER_MODEL: "google/gemini-3.7-flash" }), "google/gemini-3.7-flash");
});

test("requireKey never echoes the value", () => {
  assert.equal(requireKey("X", { X: "secret" }), "secret");
  assert.throws(() => requireKey("X", {}), (e) => e.message.includes("Missing X") && !e.message.includes("secret"));
});
