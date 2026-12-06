import { z } from "zod";

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
// Free tier on our key: Flash works, Pro and Google Search grounding are quota 0.
const csv = (v: string | undefined, d: string) => (v ?? d).split(",");
// Free tier daily limits are small per model (gemini-3.5-flash: 20 requests/day), so spread load:
// the writer gets the strongest available Flash, the small identify step uses Lite models first.
export const WRITER_MODELS = csv(process.env.GEMINI_WRITER_MODELS, "gemini-3.5-flash,gemini-3-flash-preview,gemini-2.5-flash,gemini-flash-lite-latest");
export const LIGHT_MODELS = csv(process.env.GEMINI_LIGHT_MODELS, "gemini-flash-lite-latest,gemini-2.5-flash-lite,gemini-3-flash-preview,gemini-2.5-flash");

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
  if (res.status === 503 || res.status === 500) throw new BusyError(`Gemini ${model} ${res.status}: ${body?.error?.message ?? "busy"}`);
  if (!res.ok) throw new Error(`Gemini ${model} ${res.status}: ${body?.error?.message ?? "error"}`);
  const parts = body?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((p: { text?: string; thought?: boolean }) => (p.thought ? "" : p.text ?? "")).join("");
  if (!text) throw new Error(`Gemini ${model} returned no text (${body?.candidates?.[0]?.finishReason ?? "unknown"})`);
  return text;
}

export async function generateJson<T>(prompt: string, schema: z.ZodType<T>, models: string[] = WRITER_MODELS, temperature = 0.2): Promise<T> {
  const jsonSchema = cleanSchema(z.toJSONSchema(schema));
  let lastErr: unknown;
  // Free models get overloaded (503) or rate-limited (429). Walk a chain of models,
  // with one short backoff retry on a busy model, so a live run rarely fails outright.
  const deadline = Date.now() + 200_000;
  for (const model of models) {
    for (let attempt = 0; attempt < 2 && Date.now() < deadline; attempt++) {
      try {
        const text = await call(model, prompt, jsonSchema, temperature);
        return schema.parse(JSON.parse(text));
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
