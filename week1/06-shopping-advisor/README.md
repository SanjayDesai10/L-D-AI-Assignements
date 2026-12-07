# 06 — AI Shopping Advisor and Market Comparison Agent

A multi-tool LangChain agent. It answers shopping questions from the **internal store catalogue** (three custom tools plus a bonus bundle-price tool). It uses **Tavily** web search only when the user asks for market research or an external price comparison.
Full brief: [ASSIGNMENT.md](ASSIGNMENT.md)

## Setup

```bash
cd week1/06-shopping-advisor
npm install
cp .env.example .env      # set GEMINI_API_KEY and TAVILY_API_KEY
```

| Variable | Required | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes, unless using OpenRouter (below) | — |
| `TAVILY_API_KEY` | yes | — |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` |
| `PORT` | no | `3006` |

### Using OpenRouter instead of a Google key

Set `LLM_PROVIDER=openrouter` and `OPENROUTER_API_KEY=...` in `.env`. The same Gemini model (`google/gemini-3.5-flash-lite`) is then called through OpenRouter's OpenAI-compatible API. With the default, `LLM_PROVIDER=gemini`, the code uses the Google stack the brief requires. Settings are read from this folder's `.env` first, then from the shared `week1/.env`.

## Run

```bash
npm start              # start the server ([tool] / [agent] logs appear here)
npm test               # offline tests: business rules, tools, HTTP layer
npm run smoke          # send all acceptance-test prompts to the running server
CASE=5 npm run smoke   # just one case
```

## Endpoint

### `POST /shopping/chat`

```bash
curl -X POST http://localhost:3006/shopping/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"}'
```

```json
{ "response": "The ASUS Vivobook costs INR 55,000, has 16GB RAM and is in stock. The Dell Inspiron also meets the budget and RAM requirements but is currently out of stock." }
```

| Status | When |
| --- | --- |
| 200 | `{ "response": "<final agent text>" }` |
| 400 | `prompt` missing, blank, not a string, longer than 2000 chars, or malformed JSON |
| 502 | Agent/model/search failed or returned no final text |

## Tools

| Tool | Type | Zod input | Purpose |
| --- | --- | --- | --- |
| `search_product` | custom | `{ productName }` | Store price, RAM, stock for one product |
| `filter_products` | custom | `{ category, maxPrice?, minRamGB? }` | Category, budget and RAM filter. Results are sorted by price and include out-of-stock items marked `inStock:false` |
| `check_stock` | custom | `{ productName }` | Availability and number of units |
| `calculate_bundle_price` | custom (**bonus**) | `{ items:[{productName, quantity?}], budget? }` | Exact combined price, budget fit and stock check |
| `tavily_search` | external | `{ query }` | Web prices and specs for comparisons |

## Business rules (in JavaScript, `src/catalogue.js`)

- Name lookup ignores case and punctuation. It tries an exact match first, then a partial match (`"vivobook"` → ASUS Vivobook).
  - When several products match, it returns `ambiguous` with a list of candidates.
  - When nothing matches, it returns `found:false` with the catalogue names.
- `maxPrice` is **inclusive**, so the Dell Inspiron at INR 60,000 counts as "within 60000".
- RAM is stored as a string such as `"16GB"`. `parseRamGB` converts it to a number. When `minRamGB` is set, products with no RAM spec (accessories) are excluded.
- Zod rejects a negative `maxPrice`, a `minRamGB` of zero or less, non-numeric values, blank names and quantities below 1.
- The catalogue is frozen, so no tool can change it.

## Agent design (`src/agent.js`)

The system prompt sets out where each kind of claim must come from:
- **Store facts** come only from the internal tools.
- **Bundle totals** come only from `calculate_bundle_price`.
- **External prices** come only from Tavily, each with its actual source URL. Web search is used only when the user asks for market research or a comparison, not for routine store lookups.
- **General questions**, such as "what is an operating system?", are answered directly without tools.

Other rules in the prompt:
- Out-of-stock products are never recommended as available to buy now.
- Comparisons must say they are approximate. The catalogue has no exact model number, CPU or storage, so it can't make a true like-for-like comparison.
- Store prices, external findings and the recommendation are labelled separately.

The agent coordinates the tools itself, with no keyword routing. The final answer is the only thing returned. The full tool trace is logged on the server.

### Example server log

```
[shopping] prompt: Compare ASUS Vivobook with online prices
[tool] search_product {"productName":"ASUS Vivobook"} -> {"found":true,"source":"store catalogue","product":{"name":"ASUS Vivobook","price":55000,...}}
[agent] tool requested: search_product {"productName":"ASUS Vivobook"}
[agent] tool requested: tavily_search {"query":"ASUS Vivobook 16GB price India"}
[agent] tool result (tavily_search): {"query":"ASUS Vivobook 16GB price India","results":[{"url":"https://...
```

## Acceptance tests

| Prompt | Expected behaviour |
| --- | --- |
| Price of MacBook Air? | Internal lookup: INR 90,000 |
| Laptops under or equal to INR 60,000? | Lenovo, ASUS and Dell; discloses Dell out of stock |
| Is Dell Inspiron available? | Out of stock |
| Recommend an available 16GB laptop within INR 60,000 | ASUS Vivobook |
| Compare ASUS Vivobook with online prices | Internal tool + Tavily; discloses model uncertainty |
| Laptop and accessories within INR 60,000 | Multiple lookups + bundle total that fits the budget |
| What is an operating system? | Direct LLM answer, no tools |
