import "server-only";
import type { ChatMessage } from "@/lib/ghost";

// Thin provider wrapper. Swap for Amazon Bedrock later; keep the same export.
export async function chatJSON(messages: ChatMessage[]): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!key || !model) throw new Error("AI_NOT_CONFIGURED");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20_000);
  try {
      const res = await fetch(`${process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1"}/chat/completions`, {      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, response_format: { type: "json_object" } }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`AI_HTTP_${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return json.choices?.[0]?.message?.content ?? "{}";
  } finally {
    clearTimeout(t);
  }
}
