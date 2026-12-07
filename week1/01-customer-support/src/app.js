/**
 * Express application for POST /support/reply.
 * The model call is injected (`generateReply`) so validation and error
 * handling can be tested without a network call or an API key.
 */
import express from "express";
import { ALLOWED_TONES, buildPrompt } from "./prompt.js";

const MAX_NAME_LENGTH = 100;
const MAX_COMPLAINT_LENGTH = 4000;

/** Returns an error message, or null when the body is valid. */
export function validateRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object";
  }
  const { customerName, complaint, tone } = body;

  if (typeof customerName !== "string" || !customerName.trim()) {
    return "customerName must be a non-empty string";
  }
  if (customerName.trim().length > MAX_NAME_LENGTH) {
    return `customerName must be at most ${MAX_NAME_LENGTH} characters`;
  }
  if (typeof complaint !== "string" || !complaint.trim()) {
    return "complaint must be a non-empty string";
  }
  if (complaint.trim().length > MAX_COMPLAINT_LENGTH) {
    return `complaint must be at most ${MAX_COMPLAINT_LENGTH} characters`;
  }
  if (typeof tone !== "string" || !ALLOWED_TONES.includes(tone.trim().toLowerCase())) {
    return `tone must be one of: ${ALLOWED_TONES.join(", ")}`;
  }
  return null;
}

/**
 * @param {{ generateReply: (prompt: string) => Promise<string | undefined> }} deps
 */
export function createApp({ generateReply }) {
  const app = express();
  app.use(express.json({ limit: "20kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/support/reply", async (req, res) => {
    // Validate BEFORE the paid model call.
    const error = validateRequest(req.body);
    if (error) return res.status(400).json({ error });

    const input = {
      customerName: req.body.customerName.trim(),
      complaint: req.body.complaint.trim(),
      tone: req.body.tone.trim().toLowerCase(),
    };

    try {
      const text = (await generateReply(buildPrompt(input)))?.trim();
      if (!text) {
        return res.status(502).json({ error: "AI service returned an empty answer" });
      }
      return res.status(200).json({ response: text });
    } catch (err) {
      console.error("Gemini call failed:", err?.message ?? err);
      return res.status(502).json({ error: "AI service failed" });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));

  // Malformed JSON and other body-parser errors -> 400; anything else -> 500.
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
