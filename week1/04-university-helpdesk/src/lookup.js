/**
 * Plain JavaScript lookup — no AI involved. Tested directly in test/lookup.test.js.
 */
import { universityInformation } from "./data.js";

// Common alternative spellings / phrasings mapped to the canonical topic.
// The agent picks the topic from the user's wording; aliases make the lookup forgiving.
const ALIASES = {
  attendence: "attendance",
  exam: "examination",
  exams: "examination",
  examinations: "examination",
  "end-term": "examination",
  "end term": "examination",
  "end-term examination": "examination",
  "exam schedule": "examination",
  fee: "fees",
  "fee payment": "fees",
  "semester fee": "fees",
  "semester fees": "fees",
  tuition: "fees",
  library: "library",
  "library hours": "library",
  "library timings": "library",
  assignment: "assignments",
  "late submission": "assignments",
  "late submissions": "assignments",
  "assignment deadline": "assignments",
  scholarships: "scholarship",
  "merit scholarship": "scholarship",
};

export const availableTopics = universityInformation.map((entry) => entry.topic);

/** Lowercases, trims and collapses internal whitespace. */
export function normalizeTopic(topic) {
  return String(topic ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Finds the policy for a topic.
 * @returns {{found: true, topic: string, information: string} | {found: false, requestedTopic: string, availableTopics: string[], message: string}}
 */
export function getUniversityInformation(topic) {
  const normalized = normalizeTopic(topic);
  const canonical = ALIASES[normalized] ?? normalized;
  const entry = universityInformation.find((e) => e.topic === canonical);

  if (entry) return { found: true, topic: entry.topic, information: entry.information };

  return {
    found: false,
    requestedTopic: normalized,
    availableTopics,
    message: "No university information is recorded for this topic.",
  };
}
