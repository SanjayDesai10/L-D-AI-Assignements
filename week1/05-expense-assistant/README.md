# 05 — AI Smart Expense Assistant

A multi-tool LangChain agent that answers spending questions in plain language. **All arithmetic is done in JavaScript**; the model only chooses which tools to call and explains the results.
Full brief: [ASSIGNMENT.md](ASSIGNMENT.md)

## Setup

```bash
cd week1/05-expense-assistant
npm install
cp .env.example .env      # set GEMINI_API_KEY
```

| Variable | Required | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes, unless using OpenRouter (below) | — |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` |
| `PORT` | no | `3005` |

### Using OpenRouter instead of a Google key

Set `LLM_PROVIDER=openrouter` and `OPENROUTER_API_KEY=...` in `.env`. The same Gemini model (`google/gemini-3.5-flash-lite`) is then called through OpenRouter's OpenAI-compatible API. With the default, `LLM_PROVIDER=gemini`, the code uses the Google stack the brief requires. Settings are read from this folder's `.env` first, then from the shared `week1/.env`.

## Run

```bash
npm start          # start the server ([tool] logs appear here)
npm test           # offline tests: reference values, tools, HTTP layer
npm run smoke      # send the acceptance-test prompts to the running server
```

## Endpoint

### `POST /expenses/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, non-blank, ≤ 2000 chars |
| `allowChanges` | boolean | **optional (bonus)**. Only `true` enables `add_expense` |

```bash
curl -X POST http://localhost:3005/expenses/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Where am I spending the most money and how much budget is left?"}'
```

```json
{ "response": "Shopping is your highest category at INR 5,500. You have spent INR 13,500 of your INR 20,000 budget, leaving INR 6,500. ..." }
```

| Status | When |
| --- | --- |
| 200 | `{ "response": "<final agent text>" }` |
| 400 | Invalid `prompt`, non-boolean `allowChanges`, or malformed JSON |
| 502 | Agent/model failed or returned no final text |

## Tools

| Tool | Zod input | Returns |
| --- | --- | --- |
| `get_total_expenses` | `{}` | total, transaction count |
| `get_category_expenses` | `{ category: string }` | category total, or `found:false` with the recorded categories |
| `get_expense_breakdown` | `{}` | per-category amount and % share (highest first), plus `highestCategories` (more than one if tied) |
| `get_budget_status` | `{ proposedAmount?: number > 0 }` | budget, spent, remaining. With `proposedAmount`, also the balance after that purchase and how much it exceeds the budget by |
| `add_expense` *(bonus)* | `{ category: string, amount: number > 0 }` | the added record, new total and remaining |

`get_budget_status` takes an optional `proposedAmount`, which the brief allows. This lets "Can I spend another INR 8,000?" get its exact answer (exceeds the budget by INR 1,500) from JavaScript instead of the model doing the maths.

## Design

- `src/expenses.js` holds the pure business functions, built with `filter`/`reduce`. They take a ledger and never change it, apart from `addExpense`. Category names are normalized (`"FOOD"` and `"foods"` both match `food`).
- `src/tools.js` wraps each function as its own `tool()` with a Zod schema, and logs every real execution with its arguments and result.
- `src/agent.js` registers all four tools with one agent. The system prompt says:
  - every number must come from a tool result;
  - combined questions should call several tools;
  - unknown categories must be reported as such, not guessed;
  - advice must use the real breakdown and be kept apart from the facts.
- **Bonus: authorization is enforced in code.** There are two agents:
  - The default agent has **no write tool**, so it cannot change data whatever the prompt says.
  - The agent with `add_expense` is used only when the request body has `"allowChanges": true`.
  - `addExpense` itself checks for a positive, finite amount.
  - Changes are kept **in memory only and reset on restart**.

```bash
curl -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Add an expense of INR 500 for food","allowChanges":true}'
```

### Example server log

```
[expenses] prompt: Can I spend another INR 8,000?
[tool] get_budget_status {"proposedAmount":8000} -> {"currency":"INR","budget":20000,"totalSpent":13500,"remaining":6500,...,"proposedPurchase":{"amount":8000,"remainingAfterPurchase":-1500,"withinBudget":false,"exceedsBudgetBy":1500}}
```

## Reference values (verified by `npm test`)

| Category | INR |
| --- | ---: |
| Food | 2,200 |
| Travel | 1,800 |
| Shopping | 5,500 |
| Entertainment | 2,200 |
| Utilities | 1,800 |
| **Total** | **13,500** |
| **Remaining** | **6,500** |

## Acceptance tests

| Prompt | Expected |
| --- | --- |
| How much have I spent? | INR 13,500 |
| How much did I spend on food? | INR 2,200 |
| Which category is highest? | Shopping |
| How much budget remains? | INR 6,500 |
| Can I spend another INR 8,000? | Exceeds budget by INR 1,500 |
| How can I reduce expenses? | Suggestions grounded in the breakdown |
| How much did I spend on rent? | No recorded category |
