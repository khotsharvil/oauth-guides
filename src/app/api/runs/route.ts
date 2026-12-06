import { runAgent } from "@/lib/agent";
import { getLibrary, getRun, slugify } from "@/lib/store";

// Runs execute in this long-lived Node process (Railway), not in a serverless function,
// so a run keeps going if the browser tab closes. Progress is saved after every step.
const running = new Set<string>();
const MAX_CONCURRENT = 2; // free-tier model quota
const FRESH_MS = 24 * 60 * 60 * 1000;

export async function POST(req: Request) {
  const { input, regenerate } = (await req.json().catch(() => ({}))) as { input?: string; regenerate?: boolean };
  const clean = (input ?? "").trim().slice(0, 120);
  if (clean.length < 2) return Response.json({ error: "Type an app name or website." }, { status: 400 });
  const base = slugify(clean);
  if (!base) return Response.json({ error: "Type an app name or website." }, { status: 400 });

  // A curated library guide answers instantly; "regenerate" runs the agent from scratch beside it.
  if (!regenerate && (await getLibrary(base))) return Response.json({ slug: base });
  const slug = (await getLibrary(base)) ? `${base}-live` : base;

  const existing = await getRun(slug);
  if (existing?.status === "running" && running.has(slug)) return Response.json({ slug });
  if (!regenerate && existing?.status === "done" && Date.now() - Date.parse(existing.updatedAt) < FRESH_MS) return Response.json({ slug });
  if (running.size >= MAX_CONCURRENT) {
    return Response.json({ error: "The live agent is busy with other guides (free-tier limits). Try again in a minute." }, { status: 429 });
  }

  running.add(slug);
  runAgent(slug, clean).finally(() => running.delete(slug));
  // Give the first step a moment to write, so the guide page has a record to show.
  await new Promise((r) => setTimeout(r, 300));
  return Response.json({ slug });
}
