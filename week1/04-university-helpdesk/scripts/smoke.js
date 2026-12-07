/**
 * Sends the acceptance-test prompts to a RUNNING server (npm start) and prints results.
 * Watch the server terminal for [tool] logs. Usage: npm run smoke   (one case: CASE=3 npm run smoke)
 */
const BASE_URL = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3004}`;

const prompts = [
  "Can I enter the library at 9 PM?",
  "When must I pay fees?",
  "Is 70% attendance enough?",
  "When are exams and fees due?",
  "What is the hostel Wi-Fi password?",
  "Am I guaranteed a scholarship with 9.2 CGPA?",
  "What time does the library close?",
  "I submitted my assignment 2 days late. What happens?",
];

const selected = process.env.CASE ? [prompts[Number(process.env.CASE) - 1]].filter(Boolean) : prompts;

for (const prompt of selected) {
  try {
    const res = await fetch(`${BASE_URL}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const json = await res.json();
    console.log(`\n=== ${prompt} — HTTP ${res.status}`);
    console.log(json.response ?? json.error);
  } catch (err) {
    console.error(`\nRequest failed: ${err.message}. Is the server running at ${BASE_URL}?`);
    process.exitCode = 1;
    break;
  }
}
