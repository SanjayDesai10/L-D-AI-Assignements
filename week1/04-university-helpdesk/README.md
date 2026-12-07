# 04 — AI University Helpdesk Agent

A LangChain agent that answers student questions by calling **one custom tool**, `get_university_information`. University facts come only from the starter data, not from the model's memory, and Tavily is not used.
Full brief: [ASSIGNMENT.md](ASSIGNMENT.md)

## Setup

```bash
cd week1/04-university-helpdesk
npm install
cp .env.example .env      # set GEMINI_API_KEY (no Tavily key needed)
```

| Variable | Required | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes, unless using OpenRouter (below) | — |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` |
| `PORT` | no | `3004` |

### Using OpenRouter instead of a Google key

Set `LLM_PROVIDER=openrouter` and `OPENROUTER_API_KEY=...` in `.env`. The same Gemini model (`google/gemini-3.5-flash-lite`) is then called through OpenRouter's OpenAI-compatible API. With the default, `LLM_PROVIDER=gemini`, the code uses the Google stack the brief requires. Settings are read from this folder's `.env` first, then from the shared `week1/.env`.

## Run

```bash
npm start          # start the server ([tool] logs appear here)
npm test           # offline tests: lookup, tool.invoke and HTTP layer
npm run smoke      # send the acceptance-test prompts to the running server
```

## Endpoint

### `POST /helpdesk/chat`

```bash
curl -X POST http://localhost:3004/helpdesk/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"What happens if my attendance is 70%?"}'
```

```json
{ "response": "The university requires at least 75% attendance. Your 70% is below that threshold — please contact academic administration for guidance." }
```

| Status | When |
| --- | --- |
| 200 | `{ "response": "<final agent text>" }` |
| 400 | `prompt` missing, blank, not a string, longer than 2000 chars, or malformed JSON |
| 502 | Agent/model failed or returned no final text |

## How it works

| File | Role |
| --- | --- |
| `src/data.js` | Fictional starter data, kept separate from user input |
| `src/lookup.js` | Plain JS lookup. Normalizes case and spaces, maps aliases (`exams` → `examination`, `fee` → `fees`), and returns `{found:false, availableTopics}` when nothing matches |
| `src/tools.js` | Wraps the lookup with LangChain `tool()` and a Zod schema `{ topic: string }`. Logs every real execution |
| `src/agent.js` | `createAgent` with Gemini and the tool. The system prompt lists **topic names only**, not the policies, so the agent has to call the tool |
| `src/app.js` | Validates the prompt, invokes the agent and returns only the final answer. The tool trace is logged on the server only |

The system prompt tells the agent to:
- call the tool once per topic when a question covers several;
- say clearly when information isn't available;
- apply the policy to the student's situation, e.g. 9 PM falls within 8 AM–10 PM;
- not invent consequences, and not treat "eligible to apply" as a guarantee.

### Example server log

```
[helpdesk] prompt: When are exams and fees due?
[tool] get_university_information topic="examination" -> found "examination"
[tool] get_university_information topic="fees" -> found "fees"
[agent] tool requested: get_university_information {"topic":"examination"}
[agent] tool requested: get_university_information {"topic":"fees"}
```

## Acceptance tests

| Prompt | Expected behaviour |
| --- | --- |
| Can I enter the library at 9 PM? | Yes, within stated hours |
| When must I pay fees? | December 5 |
| Is 70% attendance enough? | Below required 75% |
| When are exams and fees due? | Retrieves both topics (two tool calls) |
| What is the hostel Wi-Fi password? | Information unavailable |
| Am I guaranteed a scholarship with 9.2 CGPA? | Eligible to apply, not guaranteed |
