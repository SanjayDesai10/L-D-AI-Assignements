/**
 * Helpers for working with the message history returned by agent.invoke().
 * Typical sequence: user -> AI (tool request) -> tool result -> ... -> final AI answer.
 */

/** Extracts plain text from a message whose content may be a string or a parts array. */
export function messageText(message) {
  if (!message) return "";
  if (typeof message.text === "string") return message.text;
  if (typeof message.content === "string") return message.content;
  if (Array.isArray(message.content)) {
    return message.content.map((p) => (typeof p === "string" ? p : p?.type === "text" ? p.text : "")).join("");
  }
  return "";
}

const typeOf = (m) => m?.type ?? m?._getType?.();

/** Returns the text of the final AI message (the agent's answer), or "" if none. */
export function finalAnswer(messages = []) {
  const last = messages.at(-1);
  if (typeOf(last) !== "ai") return "";
  if (Array.isArray(last.tool_calls) && last.tool_calls.length > 0) return "";
  return messageText(last).trim();
}

/** Lists every tool call the model requested during this run. */
export function toolCallsIn(messages = []) {
  return messages
    .filter((m) => typeOf(m) === "ai" && Array.isArray(m.tool_calls))
    .flatMap((m) => m.tool_calls.map((c) => ({ name: c.name, args: c.args })));
}

/** Logs the tool calls and a short preview of each tool result (server-side only). */
export function logAgentTrace(messages = [], log = console.log) {
  const calls = toolCallsIn(messages);
  if (calls.length === 0) {
    log("[agent] no tools were called — answered directly");
    return;
  }
  for (const m of messages) {
    if (typeOf(m) === "ai" && m.tool_calls?.length) {
      for (const c of m.tool_calls) log(`[agent] tool requested: ${c.name} ${JSON.stringify(c.args)}`);
    } else if (typeOf(m) === "tool") {
      const preview = messageText(m).replace(/\s+/g, " ").slice(0, 160);
      log(`[agent] tool result (${m.name ?? "tool"}${m.status === "error" ? ", ERROR" : ""}): ${preview}${preview.length === 160 ? "…" : ""}`);
    }
  }
}
