/**
 * Express application for POST /expenses/chat.
 * Agents are injected so the HTTP layer can be tested with stubs.
 */
import express from "express";
import { finalAnswer, logAgentTrace } from "./agentUtils.js";

const MAX_PROMPT_LENGTH = 2000;

export function validateRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Request body must be a JSON object";
  const { prompt, allowChanges } = body;
  if (typeof prompt !== "string" || !prompt.trim()) return "A non-empty prompt string is required";
  if (prompt.trim().length > MAX_PROMPT_LENGTH) return `prompt must be at most ${MAX_PROMPT_LENGTH} characters`;
  if (allowChanges !== undefined && typeof allowChanges !== "boolean") return "allowChanges, when provided, must be a boolean";
  return null;
}

/**
 * @param {{ agent: any, writeAgent?: any, log?: Function }} deps
 *   agent:      read-only agent (default)
 *   writeAgent: bonus agent that can add expenses; used ONLY when the request sets allowChanges: true
 */
export function createApp({ agent, writeAgent, log = console.log }) {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/expenses/chat", async (req, res) => {
    const error = validateRequest(req.body);
    if (error) return res.status(400).json({ error });

    const prompt = req.body.prompt.trim();
    // Authorization is an application decision: the read-only agent has no write tool at all.
    const canWrite = req.body.allowChanges === true && Boolean(writeAgent);
    log(`[expenses] prompt: ${prompt}${canWrite ? " (changes authorized)" : ""}`);

    try {
      const result = await (canWrite ? writeAgent : agent).invoke({ messages: [{ role: "user", content: prompt }] });
      logAgentTrace(result.messages, log);

      const text = finalAnswer(result.messages);
      if (!text) return res.status(502).json({ error: "AI service returned an empty answer" });
      return res.status(200).json({ response: text });
    } catch (err) {
      console.error("Agent call failed:", err?.message ?? err);
      return res.status(502).json({ error: "AI service failed" });
    }
  });

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));

  app.use((err, _req, res, _next) => {
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Request body must be valid JSON" });
    if (err?.type === "entity.too.large") return res.status(413).json({ error: "Request body too large" });
    console.error("Unexpected error:", err);
    return res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
