import { z } from "zod";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
// Free tier on our key: Flash works, Pro and Google Search grounding are quota 0.
const PRIMARY = process.env.GEMINI_MODEL ?? "gemini-3.5-flash";
const FALLBACK = process.env.GEMINI_FALLBACK_MODEL ?? "gemini-2.5-flash";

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

async function call(model: string, prompt: string, jsonSchema?: unknown, temperature = 0.2): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const res = await fetch(`${BASE}/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        ...(jsonSchema ? { responseMimeType: "application/json", responseJsonSchema: jsonSchema } : {}),
      },
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const body = await res.json();
  if (res.status === 429) throw new QuotaError(body?.error?.message ?? "quota exceeded");
  if (!res.ok) throw new Error(`Gemini ${model} ${res.status}: ${body?.error?.message ?? "error"}`);
  const parts = body?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("");
  if (!text) throw new Error(`Gemini ${model} returned no text (${body?.candidates?.[0]?.finishReason ?? "unknown"})`);
  return text;
}

export async function generateJson<T>(prompt: string, schema: z.ZodType<T>, temperature = 0.2): Promise<T> {
  const jsonSchema = cleanSchema(z.toJSONSchema(schema));
  let lastErr: unknown;
  // One try per model keeps a live run under ~3 minutes worst case.
  for (const model of [PRIMARY, FALLBACK]) {
    try {
      const text = await call(model, prompt, jsonSchema, temperature);
      return schema.parse(JSON.parse(text));
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
