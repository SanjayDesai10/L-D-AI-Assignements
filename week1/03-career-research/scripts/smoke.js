/**
 * Sends the acceptance-test requests to a RUNNING server (npm start) and prints results.
 * Watch the server terminal for the tool-execution logs. Usage: npm run smoke
 * Tip: run one case with  CASE=2 npm run smoke  (searches cost Tavily credits).
 */
const BASE_URL = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3003}`;

const cases = [
  ["Frontend role, React skills", { targetRole: "Frontend Developer", currentSkills: ["HTML", "CSS", "JavaScript", "React"], experienceLevel: "Fresher", location: "India" }],
  ["Backend role, Node.js skills", { targetRole: "Backend Developer", currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"], experienceLevel: "Fresher", location: "India" }],
  ["AI Engineer, no AI skills", { targetRole: "AI Engineer", currentSkills: [], experienceLevel: "Fresher", location: "India" }],
  ["Different location", { targetRole: "Backend Developer", currentSkills: ["Java", "Spring Boot"], experienceLevel: "1-2 years", location: "Berlin, Germany" }],
  ["Missing target role (expect 400)", { currentSkills: ["JavaScript"], experienceLevel: "Fresher", location: "India" }],
  ["Bonus: weeksAvailable = 8", { targetRole: "DevOps Engineer", currentSkills: ["Linux", "Python"], experienceLevel: "Fresher", location: "Bengaluru, India", weeksAvailable: 8 }],
];

const selected = process.env.CASE ? [cases[Number(process.env.CASE) - 1]].filter(Boolean) : cases;

for (const [name, body] of selected) {
  try {
    console.log(`\n=== ${name} ... (agent runs can take 20-60s)`);
    const res = await fetch(`${BASE_URL}/career/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    console.log(`HTTP ${res.status}`);
    console.log(json.response ?? json.error);
  } catch (err) {
    console.error(`Request failed: ${err.message}. Is the server running at ${BASE_URL}?`);
    process.exitCode = 1;
    break;
  }
}
