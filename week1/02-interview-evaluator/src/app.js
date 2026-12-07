/**
 * Express application for POST /interview/evaluate.
 * The chat model is injected so the app can be tested with a stub.
 */
import express from "express";
import { SYSTEM_PROMPT, buildEvaluationInput } from "./prompt.js";

const REQUIRED_FIELDS = ["topic", "difficulty", "question", "candidateAnswer"];
const MAX_LENGTHS = { topic: 100, difficulty: 50, question: 2000, candidateAnswer: 6000, referenceAnswer: 6000 };

/** Returns an error message, or null when the body is valid. */
export function validateRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object";
  }
  for (const field of REQUIRED_FIELDS) {
    const value = body[field];
    // Whitespace-only answers are treated as empty.
    if (typeof value !== "string" || !value.trim()) {
      return `${field} must be a non-empty string`;
    }
    if (value.trim().length > MAX_LENGTHS[field]) {
      return `${field} must be at most ${MAX_LENGTHS[field]} characters`;
    }
  }
  // Bonus: optional reference answer.
  const { referenceAnswer } = body;
  if (referenceAnswer !== undefined && referenceAnswer !== null) {
    if (typeof referenceAnswer !== "string" || !referenceAnswer.trim()) {
      return "referenceAnswer, when provided, must be a non-empty string";
    }
    if (referenceAnswer.trim().length > MAX_LENGTHS.referenceAnswer) {
      return `referenceAnswer must be at most ${MAX_LENGTHS.referenceAnswer} characters`;
    }
  }
  return null;
}

/** Extracts plain text from an AIMessage (content may be a string or parts array). */
export function messageText(message) {
  if (!message) return "";
  if (typeof message.text === "string") return message.text;
  if (typeof message.content === "string") return message.content;
  if (Array.isArray(message.content)) {
    return message.content.map((p) => (typeof p === "string" ? p : p?.type === "text" ? p.text : "")).join("");
  }
  return "";
}

/** Score band (inclusive) for each verdict in the rubric. */
export const VERDICT_BANDS = {
  "correct": [9, 10],
  "mostly correct": [6, 8],
  "partially correct": [3, 5],
  "incorrect": [1, 2],
  "irrelevant": [0, 0],
};

/**
 * Keeps the "Score: n/10" line consistent with the "Verdict:" line.
 * LLMs sometimes pick a verdict and a score from different bands; the rubric is
 * enforced deterministically here by clamping the score into the verdict's band.
 * @returns {{ text: string, adjusted: null | { from: number, to: number, verdict: string } }}
 */
export function enforceScoreBand(text) {
  const scoreMatch = text.match(/^(\s*Score:\s*)(\d{1,2})(\s*\/\s*10)/im);
  const verdictMatch = text.match(/^\s*Verdict:\s*([A-Za-z ]+?)\s*\.?\s*$/im);
  if (!scoreMatch || !verdictMatch) return { text, adjusted: null };

  const verdict = verdictMatch[1].trim().toLowerCase();
  const band = VERDICT_BANDS[verdict];
  const score = Number(scoreMatch[2]);
  if (!band || (score >= band[0] && score <= band[1])) return { text, adjusted: null };

  const fixed = Math.min(band[1], Math.max(band[0], score));
  return {
    text: text.replace(scoreMatch[0], `${scoreMatch[1]}${fixed}${scoreMatch[3]}`),
    adjusted: { from: score, to: fixed, verdict },
  };
}

/**
 * @param {{ llm: { invoke: (messages: any) => Promise<any> }, log?: Function }} deps
 */
export function createApp({ llm, log = console.log }) {
  const app = express();
  app.use(express.json({ limit: "50kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/interview/evaluate", async (req, res) => {
    const error = validateRequest(req.body);
    if (error) return res.status(400).json({ error });

    const input = Object.fromEntries(
      [...REQUIRED_FIELDS, "referenceAnswer"]
        .filter((f) => typeof req.body[f] === "string")
        .map((f) => [f, req.body[f].trim()]),
    );

    try {
      const aiMessage = await llm.invoke([
        ["system", SYSTEM_PROMPT],
        ["human", buildEvaluationInput(input)],
      ]);
      const raw = messageText(aiMessage).trim();
      if (!raw) {
        return res.status(502).json({ error: "AI service returned an empty answer" });
      }
      const { text, adjusted } = enforceScoreBand(raw);
      if (adjusted) {
        log(`[evaluate] score ${adjusted.from} adjusted to ${adjusted.to} to match verdict "${adjusted.verdict}"`);
      }
      return res.status(200).json({ response: text });
    } catch (err) {
      console.error("LangChain call failed:", err?.message ?? err);
      return res.status(502).json({ error: "AI service failed" });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));

  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON" });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body too large" });
    }
    console.error("Unexpected error:", err);
    return res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
