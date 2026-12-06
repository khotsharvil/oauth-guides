import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

// Claude writes when ANTHROPIC_API_KEY is set; free Gemini models are the fallback chain.
// Models are "provider:model"; a chain is tried in order, skipping providers without a key.
// Free-tier facts we measured (Dec 2026): gemini-3.5-flash allows 20 requests/day; Gemini Pro and
// Google Search grounding have 0 free quota; Mistral's free plan needs a card for API access.
const csv = (v: string | undefined, d: string) => (v ?? d).split(",").map((s) => s.trim()).filter(Boolean);

export const WRITER_MODELS = csv(
  process.env.WRITER_MODELS,
  "anthropic:claude-sonnet-5-5,gemini:gemini-3.5-flash,gemini:gemini-3-flash-preview,gemini:gemini-2.5-flash,gemini:gemini-flash-lite-latest",
);
export const LIGHT_MODELS = csv(
  process.env.LIGHT_MODELS,
  "anthropic:claude-sonnet-5-5,gemini:gemini-flash-lite-latest,gemini:gemini-2.5-flash-lite,gemini:gemini-2.5-flash",
);

export class BusyError extends Error {}
export class QuotaError extends Error {}

// Gemini's JSON schema support is a subset; drop keys it rejects.
function cleanSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(cleanSchema);
  if (node && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$schema" || k === "additionalProperties" || k === "~standard") continue;
      out[k] = cleanSchema(v);
    }
    return out;
  }
  return node;
}

function classify(provider: string, model: string, status: number, message: string): Error {
  const msg = `${provider} ${model} ${status}: ${message}`;
  if (status === 429 || status === 402) return new QuotaError(msg);
  if (status >= 500) return new BusyError(msg);
  return new Error(msg);
}

let anthropic: Anthropic | null = null;

// Running total of Claude spend, so each guide can report what it cost (USD per million tokens).
const PRICE: Record<string, [number, number]> = { "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10], "claude-haiku-4-5": [1, 5] };
export const spend = { usd: 0 };

// Small schemas use strict structured output. The full guide schema is too large for Claude's
// constrained-decoding grammar ("compiled grammar is too large"), so for it we put the JSON Schema
// in the prompt, validate with Zod ourselves, and give Claude one repair attempt with the exact error.
async function callAnthropic<T>(model: string, prompt: string, schema: z.ZodType<T>, effort: "low" | "medium"): Promise<T> {
  anthropic ??= new Anthropic({ timeout: 180_000, maxRetries: 1 });
  const bill = (u: { input_tokens: number; output_tokens: number }) => {
    const [pin, pout] = PRICE[model] ?? [0, 0];
    spend.usd += (u.input_tokens * pin + u.output_tokens * pout) / 1e6;
  };
  const check = (stop: string | null) => {
    if (stop === "refusal") throw new Error(`anthropic ${model} declined the request`);
    if (stop === "max_tokens") throw new Error(`anthropic ${model} ran out of output tokens`);
  };
  try {
    const jsonSchema = JSON.stringify(z.toJSONSchema(schema));
    if (jsonSchema.length < 4000) {
      const res = await anthropic.messages.parse({
        model,
        max_tokens: 16000,
        output_config: { effort, format: zodOutputFormat(schema) },
        messages: [{ role: "user", content: prompt }],
      });
      bill(res.usage);
      check(res.stop_reason);
      if (res.parsed_output == null) throw new Error(`anthropic ${model} returned no parseable output`);
      return res.parsed_output as T;
    }
    const messages: Anthropic.MessageParam[] = [
      {
        role: "user",
        content: `${prompt}\n\nReturn ONLY one JSON object (no prose, no code fences) that validates against this JSON Schema:\n${jsonSchema}`,
      },
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await anthropic.messages.create({ model, max_tokens: 16000, output_config: { effort }, messages });
      bill(res.usage);
      check(res.stop_reason);
      const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      const start = text.indexOf("{");
      const end = text.lastIndexOf("}");
      let problem: string;
      try {
        const parsed = schema.safeParse(JSON.parse(text.slice(start, end + 1)));
        if (parsed.success) return parsed.data;
        problem = parsed.error.message.slice(0, 2000);
      } catch (e) {
        problem = `Invalid JSON: ${(e as Error).message}`;
      }
      messages.push({ role: "assistant", content: res.content }, { role: "user", content: `That JSON failed validation:\n${problem}\nReturn the corrected full JSON object only.` });
    }
    throw new Error(`anthropic ${model} could not produce valid JSON`);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new QuotaError(`anthropic ${model} 429: ${e.message}`);
    if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) throw new QuotaError(`anthropic ${model} 402: out of credits`);
    if (e instanceof Anthropic.InternalServerError || e instanceof Anthropic.APIConnectionError) throw new BusyError(`anthropic ${model}: ${e.message}`);
    throw e;
  }
}

async function callGemini(model: string, prompt: string, schema: unknown, temperature: number): Promise<string> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature, responseMimeType: "application/json", responseJsonSchema: cleanSchema(schema) },
    }),
    signal: AbortSignal.timeout(150_000),
  });
  const body = await res.json();
  if (!res.ok) throw classify("gemini", model, res.status, body?.error?.message ?? "error");
  const parts = body?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("");
  if (!text) throw new Error(`gemini ${model} returned no text (${body?.candidates?.[0]?.finishReason ?? "unknown"})`);
  return text;
}

const KEYS: Record<string, string> = { anthropic: "ANTHROPIC_API_KEY", gemini: "GEMINI_API_KEY" };

export async function generateJson<T>(
  prompt: string,
  schema: z.ZodType<T>,
  models: string[] = WRITER_MODELS,
  onModel?: (id: string) => void,
  temperature = 0.2,
): Promise<T> {
  const jsonSchema = z.toJSONSchema(schema);
  const effort = models === LIGHT_MODELS ? "low" : "medium";
  let lastErr: unknown = new Error("No model provider is configured");
  const deadline = Date.now() + 300_000;
  for (const id of models) {
    const [provider, model] = id.split(":");
    if (!KEYS[provider] || !process.env[KEYS[provider]]) continue;
    for (let attempt = 0; attempt < 2 && Date.now() < deadline; attempt++) {
      try {
        const out =
          provider === "anthropic"
            ? schema.parse(await callAnthropic(model, prompt, schema, effort))
            : schema.parse(JSON.parse(await callGemini(model, prompt, jsonSchema, temperature)));
        onModel?.(id);
        return out;
      } catch (e) {
        lastErr = e;
        if (e instanceof QuotaError) break;
        if (e instanceof BusyError && attempt === 0) await new Promise((r) => setTimeout(r, 4000));
        else break;
      }
    }
  }
  if (lastErr instanceof BusyError || lastErr instanceof QuotaError) throw new QuotaError(String((lastErr as Error).message));
  throw lastErr;
}
