import { createApp } from "./app.js";
import { agent, modelName, provider } from "./agent.js";

const PORT = Number(process.env.PORT) || 3004;

createApp({ agent }).listen(PORT, () => {
  console.log(`University Helpdesk Agent running on http://localhost:${PORT}`);
  console.log(`Provider: ${provider} | Model: ${modelName} | Tools: get_university_information`);
  console.log(`POST http://localhost:${PORT}/helpdesk/chat`);
});
