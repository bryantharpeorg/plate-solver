// The console, asked as the chat asks it: over MCP.
import { expect, type APIRequestContext } from "@playwright/test";

interface Tool {
  name: string;
  inputSchema: { required?: string[] };
  annotations?: { readOnlyHint?: boolean };
}

async function ask<T>(request: APIRequestContext, method: string, params: object): Promise<T> {
  const answer = await request.post("/mcp", {
    headers: { Accept: "application/json, text/event-stream", "MCP-Protocol-Version": "2025-06-18" },
    data: { jsonrpc: "2.0", id: 1, method, params },
    timeout: 120_000,
  });
  expect(answer.ok(), `${method}: ${answer.status()}`).toBe(true);
  const { result, error } = (await answer.json()) as { result?: T; error?: { message: string } };
  expect(error, method).toBeUndefined();
  return result!;
}

export const tools = async (request: APIRequestContext) =>
  (await ask<{ tools: Tool[] }>(request, "tools/list", {})).tools;

/** What a tool answers: its data, and its words. */
export async function chat<T = unknown>(request: APIRequestContext, name: string, args: object = {}) {
  const { isError, structuredContent, content } = await ask<{
    isError?: boolean;
    structuredContent?: T;
    content: { type: string; text?: string }[];
  }>(request, "tools/call", { name, arguments: args });
  const text = content.map((part) => part.text ?? `<${part.type}>`).join(" ");
  return { isError: isError === true, data: structuredContent as T, text };
}

/** An order in the chat, that has to be carried out. It can also be answered with what is in the way, which is no error. */
export async function order<T = unknown>(request: APIRequestContext, name: string, args: object = {}): Promise<T> {
  const { isError, data, text } = await chat<T & { started?: boolean }>(request, name, args);
  expect(isError || data.started === false, `${name}: ${text.slice(0, 400)}`).toBe(false);
  return data;
}
