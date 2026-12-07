/**
 * The lookup wrapped as a LangChain tool.
 * name/description/schema are what the LLM sees; the callback runs on OUR server.
 */
import { tool } from "langchain";
import * as z from "zod";
import { availableTopics, getUniversityInformation } from "./lookup.js";

export const universityInfoTool = tool(
  async ({ topic }) => {
    const result = getUniversityInformation(topic);
    console.log(`[tool] get_university_information topic="${topic}" -> ${result.found ? `found "${result.topic}"` : "not found"}`);
    return JSON.stringify(result);
  },
  {
    name: "get_university_information",
    description: `Retrieves the official university policy or deadline for ONE topic.
Available topics: ${availableTopics.join(", ")}.
Call it once per topic; call it multiple times for questions covering several topics.
Returns {found:true, information} or {found:false} when no information is recorded.`,
    schema: z.object({
      topic: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .describe(`The topic to look up, ideally one of: ${availableTopics.join(", ")}`),
    }),
  },
);
