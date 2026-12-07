/**
 * Express application for POST /career/analyze.
 * The agent is injected so the HTTP layer can be tested with a stub.
 */
import express from "express";
import { buildUserMessage, normalizeProfile, validateProfile } from "./profile.js";
import { finalAnswer, logAgentTrace, toolCallsIn } from "./agentUtils.js";

/**
 * @param {{ agent: { invoke: (input: any) => Promise<{ messages: any[] }> }, log?: Function }} deps
 */
export function createApp({ agent, log = console.log }) {
  const app = express();
  app.use(express.json({ limit: "20kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/career/analyze", async (req, res) => {
    const error = validateProfile(req.body);
    if (error) return res.status(400).json({ error });

    const profile = normalizeProfile(req.body);
    log(`[career] analyzing: ${profile.targetRole} / ${profile.experienceLevel} / ${profile.location}`);

    try {
      const result = await agent.invoke({
        messages: [{ role: "user", content: buildUserMessage(profile) }],
      });

      // Server-side trace only — never sent to the client.
      logAgentTrace(result.messages, log);
      if (!toolCallsIn(result.messages).some((c) => c.name === "tavily_search")) {
        log("[career] WARNING: agent answered without running a web search");
      }

      const text = finalAnswer(result.messages);
      if (!text) return res.status(502).json({ error: "AI service returned an empty answer" });
      return res.status(200).json({ response: text });
    } catch (err) {
      console.error("Agent call failed:", err?.message ?? err);
      return res.status(502).json({ error: "AI service or web search failed. Please try again later." });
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
