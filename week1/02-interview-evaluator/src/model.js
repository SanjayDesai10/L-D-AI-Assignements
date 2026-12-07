/**
 * Reusable LangChain chat model — created once at startup.
 * Gemini direct (ChatGoogle) by default; OpenRouter (ChatOpenAI with OpenRouter's base URL)
 * when LLM_PROVIDER=openrouter. Both expose the same invoke()/tool-calling interface,
 * so the rest of the app does not care which one is used.
 */
import { requireKey, resolveModel, resolveProvider } from "./env.js";
import { ChatGoogle } from "@langchain/google";
import { ChatOpenAI } from "@langchain/openai";

export const provider = resolveProvider();
export const modelName = resolveModel(provider);

export function createChatModel({ temperature = 0.2 } = {}) {
  if (provider === "openrouter") {
    return new ChatOpenAI({
      model: modelName,
      apiKey: requireKey("OPENROUTER_API_KEY"),
      temperature,
      maxRetries: 2,
      configuration: {
        baseURL: "https://openrouter.ai/api/v1",
        defaultHeaders: { "X-Title": "L&D AI Week 1 Assignments" },
      },
    });
  }
  return new ChatGoogle({
    model: modelName,
    apiKey: requireKey("GEMINI_API_KEY"),
    temperature,
    maxRetries: 2,
  });
}
