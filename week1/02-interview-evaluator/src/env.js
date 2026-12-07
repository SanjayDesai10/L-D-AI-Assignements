/**
 * Loads environment variables from this project's .env, then from the shared week1/.env.
 * Values already set in the shell win; the first file that defines a key wins.
 */
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const projectEnv = fileURLToPath(new URL("../.env", import.meta.url));
const sharedEnv = fileURLToPath(new URL("../../.env", import.meta.url));

dotenv.config({ path: [projectEnv, sharedEnv], quiet: true });

/**
 * Which backend to call:
 *  - "gemini"     -> Google Gemini directly (the brief's required stack)
 *  - "openrouter" -> the same Gemini model family through OpenRouter's OpenAI-compatible API
 * Defaults to gemini when GEMINI_API_KEY is set, otherwise openrouter when OPENROUTER_API_KEY is set.
 */
export function resolveProvider(env = process.env) {
  const explicit = env.LLM_PROVIDER?.trim().toLowerCase();
  if (explicit) {
    if (explicit !== "gemini" && explicit !== "openrouter") {
      throw new Error(`LLM_PROVIDER must be "gemini" or "openrouter" (got "${explicit}")`);
    }
    return explicit;
  }
  if (env.GEMINI_API_KEY) return "gemini";
  if (env.OPENROUTER_API_KEY) return "openrouter";
  throw new Error("No model API key found. Set GEMINI_API_KEY or OPENROUTER_API_KEY in .env (see .env.example).");
}

/** Model id for the chosen provider. OpenRouter ids need the "google/" prefix. */
export function resolveModel(provider, env = process.env) {
  const base = env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  if (provider === "openrouter") {
    return env.OPENROUTER_MODEL?.trim() || (base.includes("/") ? base : `google/${base}`);
  }
  return base.replace(/^google\//, "");
}

/** Throws a clear error (without printing any secret) if a required key is missing. */
export function requireKey(name, env = process.env) {
  if (!env[name]) throw new Error(`Missing ${name}. Add it to .env (see .env.example).`);
  return env[name];
}
