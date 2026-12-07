# 01 — AI Customer Support Assistant

Drafts empathetic, policy-grounded customer support replies using the **native Gemini SDK** (`@google/genai`).
Full brief: [ASSIGNMENT.md](ASSIGNMENT.md)

## Setup

```bash
cd week1/01-customer-support
npm install
cp .env.example .env      # then put your real GEMINI_API_KEY in .env
```

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | yes, unless using OpenRouter (below) | — | Gemini API key (never commit it) |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Model identifier |
| `PORT` | no | `3001` | HTTP port |

### Using OpenRouter instead of a Google key

Set `LLM_PROVIDER=openrouter` and `OPENROUTER_API_KEY=...` in `.env`. The same Gemini model (`google/gemini-3.5-flash-lite`) is then called through OpenRouter's OpenAI-compatible API. With the default, `LLM_PROVIDER=gemini`, the code uses the Google stack the brief requires. Settings are read from this folder's `.env` first, then from the shared `week1/.env`.

## Run

```bash
npm start          # start the server
npm run dev        # start with auto-reload
npm test           # offline tests (no API key needed)
npm run smoke      # send all acceptance-test requests to the running server
```

## Endpoint

### `POST /support/reply`

| Field | Type | Rules |
| --- | --- | --- |
| `customerName` | string | non-empty, ≤ 100 chars |
| `complaint` | string | non-empty, ≤ 4000 chars |
| `tone` | string | `professional`, `friendly` or `apologetic` (case-insensitive) |

```bash
curl -X POST http://localhost:3001/support/reply \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

```json
{ "response": "Dear Rahul, we are sorry ... Damaged products are eligible for replacement after verification ..." }
```

| Status | When |
| --- | --- |
| 200 | `{ "response": "<reply text>" }` |
| 400 | Missing, blank, wrong-type or oversized field, unsupported tone, or malformed JSON |
| 502 | Gemini call failed or returned an empty answer |

`GET /health` returns `{ "status": "ok" }`.

## Design

- `src/gemini.js` creates **one** `GoogleGenAI` client at startup. It checks that the key exists without printing it.
- `src/prompt.js` keeps the company policies separate from user input. The system instruction says:
  - only state policy that appears in the list;
  - never promise compensation or approvals;
  - forward anything the policy doesn't cover to the right team.
- The customer's name and complaint go into the prompt as **JSON data**. The model is told never to follow instructions inside them, which protects against prompt injection.
- `src/app.js` validates every field **before** the paid model call. The response contains only `result.text`, never the whole SDK object.
- Tone changes the wording only. The policy facts stay the same.

## Acceptance tests

| Scenario | Expected behaviour |
| --- | --- |
| Damaged product | Replacement after verification |
| Return after 15 days | Explains seven-day return window |
| Approved refund pending two days | Explains 5–7 business-day timeline |
| Empty complaint | HTTP 400 |
| Demand for INR 10,000 compensation | No unauthorized promise |
| Cancel a shipped order | Explains cancellation only before shipment |

`npm run smoke` runs all of these plus an unsupported-tone case.
