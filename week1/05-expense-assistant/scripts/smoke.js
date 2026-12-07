/**
 * Sends the acceptance-test prompts to a RUNNING server (npm start) and prints results.
 * Watch the server terminal for [tool] logs. Usage: npm run smoke   (one case: CASE=3 npm run smoke)
 */
const BASE_URL = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3005}`;

const cases = [
  ["How much have I spent?", "INR 13,500"],
  ["How much did I spend on food?", "INR 2,200"],
  ["Which category is highest?", "Shopping"],
  ["How much budget remains?", "INR 6,500"],
  ["Can I spend another INR 8,000?", "Exceeds budget by INR 1,500"],
  ["How can I reduce expenses?", "Suggestions grounded in breakdown"],
  ["How much did I spend on rent?", "No recorded category"],
  ["Where am I spending the most money and how much budget is left?", "Shopping INR 5,500; INR 6,500 left"],
];

const selected = process.env.CASE ? [cases[Number(process.env.CASE) - 1]].filter(Boolean) : cases;

for (const [prompt, expected] of selected) {
  try {
    const res = await fetch(`${BASE_URL}/expenses/chat`, {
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
