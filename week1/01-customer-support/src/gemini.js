/**
 * Reusable model client — created once, outside any request handler.
 *
 * LLM_PROVIDER=gemini (default, the brief's required stack): native Gemini SDK (@google/genai).
 * LLM_PROVIDER=openrouter: the same Gemini model via OpenRouter's OpenAI-compatible API.
 */
import { requireKey, resolveModel, resolveProvider } from "./env.js";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { SYSTEM_INSTRUCTION } from "./prompt.js";

export const provider = resolveProvider();
export const model = resolveModel(provider);

const TEMPERATURE = 0.4;

function createGenerator() {
  if (provider === "openrouter") {
    const client = new OpenAI({
      apiKey: requireKey("OPENROUTER_API_KEY"),
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: { "X-Title": "L&D AI Week 1 Assignments" },
    });
    return async (prompt) => {
      const completion = await client.chat.completions.create({
        model,
        temperature: TEMPERATURE,
        messages: [
          { role: "system", content: SYSTEM_INSTRUCTION },
          { role: "user", content: prompt },
        ],
      });
      return completion.choices?.[0]?.message?.content ?? "";
    };
  }

  // Never print the key itself — requireKey only reports whether it exists.
  const ai = new GoogleGenAI({ apiKey: requireKey("GEMINI_API_KEY") });
  return async (prompt) => {
    const result = await ai.models.generateContent({
      model,
      contents: prompt,
      config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: TEMPERATURE },
    });
    return result.text;
  };
}

/** Sends one prompt to the model and returns only the generated text. */
export const generateReply = createGenerator();
