# AI Engineering — Week 1 Solutions

Working solutions for the six Week 1 assignments. Each folder is a separate Node.js + Express project with its own `package.json`, `.env.example`, `.gitignore`, README, the original brief (`ASSIGNMENT.md`), offline tests and a smoke script.

| # | Assignment | Concept | Endpoint | Port | Keys needed |
| --- | --- | --- | --- | --- | --- |
| 01 | [AI Customer Support Assistant](01-customer-support/) | Native Gemini SDK | `POST /support/reply` | 3001 | Gemini |
| 02 | [AI Interview Feedback System](02-interview-evaluator/) | LangChain `llm.invoke()` | `POST /interview/evaluate` | 3002 | Gemini |
| 03 | [AI Career Research Assistant](03-career-research/) | Agent + Tavily search | `POST /career/analyze` | 3003 | Gemini, Tavily |
| 04 | [AI University Helpdesk Agent](04-university-helpdesk/) | Agent + 1 custom tool | `POST /helpdesk/chat` | 3004 | Gemini |
| 05 | [AI Smart Expense Assistant](05-expense-assistant/) | Agent + 4 custom tools | `POST /expenses/chat` | 3005 | Gemini |
| 06 | [AI Shopping Advisor](06-shopping-advisor/) | Agent + custom tools + Tavily | `POST /shopping/chat` | 3006 | Gemini, Tavily |

Bonus challenges implemented:
- **02:** `referenceAnswer`
- **03:** `weeksAvailable`
- **05:** `add_expense`, enabled only when the request sets `allowChanges: true`
- **06:** `calculate_bundle_price`

## Quick start (any assignment)

Put your keys **once** in `week1/.env`. Every assignment reads its own `.env` first, then this shared file. Git ignores both.

```bash
# week1/.env
LLM_PROVIDER=openrouter            # or "gemini" with a Google AI Studio key
OPENROUTER_API_KEY=sk-or-...
GEMINI_API_KEY=                    # needed only when LLM_PROVIDER=gemini
GEMINI_MODEL=gemini-3.5-flash-lite
TAVILY_API_KEY=tvly-...            # needed for 03 and 06
```

```bash
cd week1/04-university-helpdesk
npm install
npm test                 # offline tests, no keys needed
npm start                # run the server
npm run smoke            # in a second terminal: send the acceptance-test requests
CASE=3 npm run smoke     # just one of them
```

## Model provider

- `LLM_PROVIDER=gemini` (default): uses what the briefs require. That's the native `@google/genai` SDK for 01, and `ChatGoogle` from `@langchain/google` for 02–06.
- `LLM_PROVIDER=openrouter`: uses the same Gemini model through OpenRouter's OpenAI-compatible API. That's the `openai` SDK for 01, and `ChatOpenAI` with OpenRouter's base URL for 02–06.

Both providers have the same LangChain chat-model and tool-calling interface, so the agents, tools and prompts are identical. Only `src/model.js` (or `src/gemini.js` in 01) changes.

## Shared conventions

- **Stack:** JavaScript (ES modules), Express 5, `@google/genai` (01), `@langchain/google` `ChatGoogle` (02–06), `langchain` `createAgent` and `tool`, `@langchain/tavily`, and `zod`. The OpenRouter option adds `openai` (01) and `@langchain/openai` (02–06).
- **Model:** read from `GEMINI_MODEL`. The default is `gemini-3.5-flash-lite`, the model used in class.
- **Secrets:** API keys are read from `.env`, which git ignores. The code checks that keys exist but never logs them.
- **Status codes:**
  - `400`: invalid input. Validation runs **before** any paid model call.
  - `502`: an upstream AI or search failure, or an empty answer.
  - `200`: `{ "response": "<text>" }` with the final text only.
- **Testability:** each `src/app.js` exports `createApp({...})`, with the model or agent passed in. `src/server.js` connects the real client. Tests swap in stubs, so they need no network access.
- **Agents (03–06):**
  - Only the final AI message goes back to the client.
  - Every tool request and a preview of each result is logged on the server.
  - Custom tools also log their own executions.
  - User and web text is treated as data, never as instructions.
- **Deterministic logic:** lookups, filters and arithmetic run as plain JavaScript and are unit-tested against the reference values in each brief.
