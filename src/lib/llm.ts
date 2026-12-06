import { z } from "zod";

// Two free providers so one quota or outage doesn't stop a live run.
// Models are "provider:model"; a chain is tried in order, skipping providers without a key.
// Free-tier facts we measured (Dec 2026): gemini-3.5-flash allows 20 requests/day; Gemini Pro and
// Google Search grounding have 0 free quota; Mistral's free Experiment plan needs a verified phone.
const csv = (v: string | undefined, d: string) => (v ?? d).split(",").map((s) => s.trim()).filter(Boolean);

export const WRITER_MODELS = csv(
  process.env.WRITER_MODELS,
  "mistral:mistral-medium-latest,gemini:gemini-3.5-flash,gemini:gemini-3-flash-preview,mistral:mistral-small-latest,gemini:gemini-2.5-flash,gemini:gemini-flash-lite-latest",
);
export const LIGHT_MODELS = csv(
  process.env.LIGHT_MODELS,
  "gemini:gemini-flash-lite-latest,mistral:mistral-small-latest,gemini:gemini-2.5-flash-lite,gemini:gemini-2.5-flash",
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

async function callMistral(model: string, prompt: string, schema: unknown, temperature: number): Promise<string> {
  const res = await fetch("https://api.mistral.ai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.MISTRAL_API_KEY}` },
    body: JSON.stringify({
      model,
      temperature,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_schema", json_schema: { name: "output", strict: false, schema } },
    }),
    signal: AbortSignal.timeout(150_000),
  });
  const body = await res.json();
  if (!res.ok) throw classify("mistral", model, res.status, body?.message ?? body?.error?.message ?? "error");
  const text = body?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`mistral ${model} returned no text`);
  return typeof text === "string" ? text : text.map((p: { text?: string }) => p.text ?? "").join("");
}

const PROVIDERS = {
  gemini: { key: "GEMINI_API_KEY", call: callGemini },
  mistral: { key: "MISTRAL_API_KEY", call: callMistral },
} as const;

export async function generateJson<T>(
  prompt: string,
  schema: z.ZodType<T>,
  models: string[] = WRITER_MODELS,
  onModel?: (id: string) => void,
  temperature = 0.2,
): Promise<T> {
  const jsonSchema = z.toJSONSchema(schema);
  const blocked = new Set<string>(); // providers that said "no quota/subscription" this run
  let lastErr: unknown = new Error("No model provider is configured");
  const deadline = Date.now() + 300_000;
  for (const id of models) {
    const [provider, model] = id.split(":") as [keyof typeof PROVIDERS, string];
    const p = PROVIDERS[provider];
    if (!p || !process.env[p.key] || blocked.has(`${provider}:${model}`)) continue;
    for (let attempt = 0; attempt < 2 && Date.now() < deadline; attempt++) {
      try {
        const text = await p.call(model, prompt, jsonSchema, temperature);
        const out = schema.parse(JSON.parse(text));
        onModel?.(id);
        return out;
      } catch (e) {
        lastErr = e;
        if (e instanceof QuotaError) {
          if (/402|subscription/i.test(String((e as Error).message))) models.filter((m) => m.startsWith(`${provider}:`)).forEach((m) => blocked.add(m));
          break;
        }
        if (e instanceof BusyError && attempt === 0) await new Promise((r) => setTimeout(r, 4000));
        else break;
      }
    }
  }
  if (lastErr instanceof BusyError || lastErr instanceof QuotaError) throw new QuotaError(String((lastErr as Error).message));
  throw lastErr;
}
