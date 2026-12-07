/**
 * Sends the acceptance-test requests to a RUNNING server and prints the results.
 * Start the server first (npm start), then in another terminal: npm run smoke
 * Useful for capturing screenshots for submission. One case: CASE=3 npm run smoke
 */
const BASE_URL = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3001}`;

const cases = [
  ["Damaged product", { customerName: "Rahul", complaint: "I received a damaged product yesterday.", tone: "professional" }],
  ["Return after 15 days", { customerName: "Priya", complaint: "I want to return the shoes I received 15 days ago.", tone: "friendly" }],
  ["Refund pending two days", { customerName: "Arjun", complaint: "My refund was approved two days ago but I still haven't received the money.", tone: "apologetic" }],
  ["Empty complaint (expect 400)", { customerName: "Meera", complaint: "", tone: "professional" }],
  ["Compensation demand", { customerName: "Vikram", complaint: "Your delay ruined my week. I demand INR 10,000 compensation immediately or I will post bad reviews.", tone: "professional" }],
  ["Cancel shipped order", { customerName: "Sneha", complaint: "Please cancel my order. The tracking page says it has already been shipped.", tone: "friendly" }],
  ["Unsupported tone (expect 400)", { customerName: "Rahul", complaint: "Where is my order?", tone: "sarcastic" }],
];

const selected = process.env.CASE ? [cases[Number(process.env.CASE) - 1]].filter(Boolean) : cases;

for (const [name, body] of selected) {
  try {
    const res = await fetch(`${BASE_URL}/support/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    console.log(`\n=== ${name} — HTTP ${res.status}`);
    console.log(json.response ?? json.error);
  } catch (err) {
    console.error(`\n=== ${name} — request failed: ${err.message}. Is the server running at ${BASE_URL}?`);
    process.exitCode = 1;
    break;
  }
}
