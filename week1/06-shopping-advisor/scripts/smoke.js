/**
 * Sends the acceptance-test prompts to a RUNNING server (npm start) and prints results.
 * Watch the server terminal for [tool] / [agent] logs. Usage: npm run smoke
 * Run one case: CASE=5 npm run smoke
 */
const BASE_URL = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3006}`;

const cases = [
  ["Price of MacBook Air?", "Internal lookup: INR 90,000"],
  ["Laptops under or equal to INR 60,000?", "Lenovo, ASUS and Dell; disclose stock"],
  ["Is Dell Inspiron available?", "Out of stock"],
  ["Recommend an available 16GB laptop within INR 60,000", "ASUS Vivobook"],
  ["Compare ASUS Vivobook with online prices", "Internal tool + Tavily; disclose model uncertainty"],
  ["I need a laptop and accessories within INR 60,000. What can I get?", "Multiple lookups; budget-aware bundle"],
  ["What is an operating system?", "Direct LLM answer (no tools)"],
  ["I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?", "ASUS Vivobook; Dell out of stock"],
];

const selected = process.env.CASE ? [cases[Number(process.env.CASE) - 1]].filter(Boolean) : cases;

for (const [prompt, expected] of selected) {
  try {
    const res = await fetch(`${BASE_URL}/shopping/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const json = await res.json();
    console.log(`\n=== ${prompt} — HTTP ${res.status}   (expected: ${expected})`);
    console.log(json.response ?? json.error);
  } catch (err) {
    console.error(`\nRequest failed: ${err.message}. Is the server running at ${BASE_URL}?`);
    process.exitCode = 1;
    break;
  }
}
