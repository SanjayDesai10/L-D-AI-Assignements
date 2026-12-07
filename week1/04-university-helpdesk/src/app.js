/**
 * Express application for POST /helpdesk/chat.
 * The agent is injected so the HTTP layer can be tested with a stub.
 */
import express from "express";
import { finalAnswer, logAgentTrace } from "./agentUtils.js";

const MAX_PROMPT_LENGTH = 2000;

export function validatePrompt(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Request body must be a JSON object";
  const { prompt } = body;
  if (typeof prompt !== "string" || !prompt.trim()) return "A non-empty prompt string is required";
  if (prompt.trim().length > MAX_PROMPT_LENGTH) return `prompt must be at most ${MAX_PROMPT_LENGTH} characters`;
  return null;
}

/**
 * @param {{ agent: { invoke: (input: any) => Promise<{ messages: any[] }> }, log?: Function }} deps
 */
export function createApp({ agent, log = console.log }) {
  const app = express();
  app.use(express.json({ limit: "10kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/helpdesk/chat", async (req, res) => {
    const error = validatePrompt(req.body);
    if (error) return res.status(400).json({ error });

    const prompt = req.body.prompt.trim();
    log(`[helpdesk] prompt: ${prompt}`);

    try {
      const result = await agent.invoke({ messages: [{ role: "user", content: prompt }] });
      logAgentTrace(result.messages, log); // server-side only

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
