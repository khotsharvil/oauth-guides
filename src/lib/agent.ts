import { z } from "zod";
import { generateJson, LIGHT_MODELS, QuotaError, spend } from "./llm";
import { probePortal } from "./probe";
import { Guide, type GuideRecord, type Probe, type Source } from "./schema";
import { getRun, saveRun } from "./store";
import { verifyGuide } from "./verify";
import { extract, hostOf, rootDomain, search, type SearchHit } from "./web";

const MAX_OFFICIAL = 5;
const MAX_COMMUNITY = 3;
const SOURCE_CHARS = 9_000;

const Identity = z.object({
  found: z.boolean().describe("false if no real product with an API can be identified"),
  appName: z.string(),
  website: z.string().nullable(),
  developerPortal: z.string().nullable().describe("URL where developers create/register apps, if visible in results"),
  officialDomains: z
    .array(z.string())
    .describe("Domains hosting the provider's OFFICIAL docs, e.g. ['calendly.com']. Include docs hosted by the owner or parent company on other domains, e.g. LinkedIn's API docs are on learn.microsoft.com; WhatsApp and Instagram API docs are on developers.facebook.com."),
  docUrls: z.array(z.string()).describe("Up to 5 result URLs from the provider's own docs most relevant to creating an OAuth app, scopes, and app review/verification. Only URLs that appear in the results."),
  authGuess: z.enum(["oauth2", "oauth1", "api_key_only", "oauth2_and_api_key", "unknown"]),
  interpretation: z.string().nullable().describe("If the input was ambiguous or misspelled, which product you picked and why. Else null."),
  composioSlug: z.string().describe("Lowercase toolkit slug Composio would likely use, e.g. 'googlecalendar', 'calendly'"),
});

type Ctx = { rec: GuideRecord; t0: number; searches: number; pages: number; modelCalls: number };

async function log(ctx: Ctx, step: string, message: string) {
  ctx.rec.events.push({ at: new Date().toISOString(), step, message });
  await saveRun(ctx.rec);
}

function hitsBlock(hits: SearchHit[]) {
  return hits.map((h, i) => `[${i + 1}] ${h.title}\n${h.url}\n${h.content.slice(0, 400)}`).join("\n\n");
}

async function identify(ctx: Ctx, input: string) {
  const isUrl = /\.[a-z]{2,}(\/|$)/i.test(input.trim());
  const q = isUrl ? `${hostOf(input.startsWith("http") ? input : `https://${input}`)} developer API OAuth app` : `${input} developer API OAuth app create`;
  const hits = await search(q, 8);
  ctx.searches++;
  ctx.modelCalls++;
  const id = await generateJson(
    `A developer typed "${input}" into a tool that writes OAuth app setup guides. Identify which product they mean and its official developer documentation, using ONLY these search results. If the name looks misspelled, pick the most likely real product and say so in interpretation. If it could be several products, pick the one with a developer API and say which.

Search results:
${hitsBlock(hits)}`,
    Identity,
    LIGHT_MODELS,
  );
  // Only trust URLs the search actually returned on the provider's own domains.
  const roots = new Set(id.officialDomains.map((d) => rootDomain(d.replace(/^www\./, ""))));
  // Providers move docs to new domains (Slack -> docs.slack.dev); also accept hosts with the brand as a whole label.
  const brand = id.appName.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, "");
  const official = (url: string) => {
    const host = hostOf(url);
    // Issues, forums and Q&A on the provider's own domain are users talking, not the provider.
    if (/\/(issues|discussions|questions|t)\//i.test(new URL(url).pathname)) return false;
    if (/^(community|forum|forums|discuss|devforum)\./.test(host)) return false;
    return roots.has(rootDomain(host)) || (brand.length >= 4 && host.split(".").slice(0, -1).includes(brand));
  };
  const fromHits = new Set(hits.map((h) => h.url));
  id.docUrls = id.docUrls.filter((u) => fromHits.has(u) && official(u));
  if (!id.docUrls.length) id.docUrls = hits.filter((h) => official(h.url)).slice(0, 3).map((h) => h.url);
  return { id, official };
}

async function research(ctx: Ctx, appName: string, official: (url: string) => boolean, docUrls: string[], composioSlug: string) {
  const [policyHits, distHits, communityHits, composio] = await Promise.all([
    search(`${appName} OAuth scopes app review verification publish production requirements`, 8),
    search(`${appName} OAuth app distribute to other users workspaces public distribution production mode`, 6),
    search(`${appName} OAuth app approval review how long rejected developers`, 8),
    fetchComposio(composioSlug),
  ]);
  ctx.searches += 3;
  const officialHits = [...policyHits, ...distHits];

  const officialUrls = [...new Set([...docUrls, ...officialHits.filter((h) => official(h.url)).map((h) => h.url)])].slice(0, MAX_OFFICIAL);
  const communityPicks = communityHits
    // Skip Composio (read separately) and demo-hosting sites, which are often other AI-generated guides: citing them is circular.
    .filter((h) => !official(h.url) && !/(composio\.dev|vercel\.app|netlify\.app|github\.io|pages\.dev)$/.test(hostOf(h.url)))
    // Off-topic threads (another platform's app review) are noise: keep only ones that name the app.
    .filter((h) => `${h.title} ${h.content}`.toLowerCase().includes(appName.toLowerCase().split(/\s+/)[0]))
    .slice(0, MAX_COMMUNITY);

  await log(ctx, "research", `Reading ${officialUrls.length} official pages, ${communityPicks.length} community threads${composio ? ", and Composio's toolkit page" : ""}`);
  const pages = await extract([...officialUrls, ...communityPicks.map((h) => h.url)]);
  ctx.pages += pages.size;

  const now = new Date().toISOString();
  const sources: Source[] = [];
  const add = (url: string, title: string, kind: Source["kind"], text: string) =>
    sources.push({ id: `S${sources.length + 1}`, url, title, kind, fetchedAt: now, text: text.slice(0, SOURCE_CHARS) });

  for (const u of officialUrls) if (pages.get(u)) add(u, officialHits.find((h) => h.url === u)?.title ?? u, "official", pages.get(u)!);
  // Community pages often block extraction; the search snippet is still real text from that page.
  for (const h of communityPicks) add(h.url, h.title, "community", pages.get(h.url) ?? h.content);
  if (composio) add(composio.url, `Composio docs: ${appName} toolkit`, "composio", composio.text);
  const generic = await fetchText("https://docs.composio.dev/docs/auth-configuration/custom-auth-configs.md");
  if (generic) add("https://docs.composio.dev/docs/auth-configuration/custom-auth-configs.md", "Composio docs: custom auth configs", "composio", generic);
  return sources;
}

async function fetchText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

// Composio publishes a page per toolkit; keep the header + FAQ, drop the long tool list.
async function fetchComposio(slug: string) {
  const url = `https://docs.composio.dev/toolkits/${slug}.md`;
  const text = await fetchText(url);
  if (!text || /# Page not found/i.test(text)) return null;
  return { url, text: text.split(/\n## Tools\b/)[0] };
}

function writerPrompt(input: string, id: z.infer<typeof Identity>, sources: Source[], probe: Probe | null) {
  const src = sources.map((s) => `<source id="${s.id}" kind="${s.kind}" url="${s.url}">\n${s.text}\n</source>`).join("\n\n");
  return `You write OAuth app setup guides for developers who build AI agents on Composio (an integration platform). A developer needs to create an OAuth app with "${id.appName}" and get it approved so their agent can act in users' accounts.

Write the guide ONLY from the sources below. Rules that matter more than polish:
- Every factual claim goes in "claims" with a short id (c1, c2...). Reference claim ids from sections. Aim for 15-30 claims: back each step, requirement, wait time and error with one.
- label "sourced": you MUST give sourceId and a quote copied character-for-character from that source (10-40 words, one contiguous fragment, no ellipses, no edits). If you cannot quote it, label it "uncertain" with a note.
- label "community": same rule, from a kind="community" source (forums, Reddit, blogs). Use these for real-world approval times and rejection reasons.
- Never label anything "tested": nobody has walked this portal for this guide.
- Put numbers (days, user limits, prices) in a claim only if the quote contains that number. Otherwise describe without the number and mark uncertain.
- If the sources are thin, say less and mark more as uncertain. A confident invented step is the worst possible output.
- Step "detail": use exact button/field labels only if a source shows them. For labels, trust kind="official" sources over kind="composio" and kind="community" ones, and prefer the most recently updated page.
- labelConflicts: if two sources name the same button, field or menu differently (e.g. one says "Authorization callback URL", another "Redirect URIs"), list each name verbatim. Dashboards get redesigned and docs lag, so a conflict is a warning for the developer to check their screen.
- who="you" for anything needing a human: consent clicks, identity/business verification, legal pages, payment, review videos, partner applications. who="agent" for things a coding agent can do (writing config, registering redirect URIs via API/manifest, code).
- Composio specifics: if the Composio source says managed OAuth is available, say developers can start with it and when they'd need their own app. The redirect URI to register must exactly match the oauth_redirect_uri in the Composio auth config; quote the Composio source for the URL.
- Difficulty: easy = minutes, no review; medium = some review or paperwork, days; hard = verification/security assessment, weeks; gated = partner/approval that may be refused.
- BE BRIEF; developers skim. oneLiner <= 30 words. topBlocker <= 18 words. yourWork and waiting <= 8 words each (e.g. "10 minutes", "none", "2-6 weeks"). Step titles <= 6 words. Step detail <= 2 short sentences. 3-6 steps per stage, 2-4 whenItBreaks, 3-4 roundTrip checks, requirements as short noun phrases.
- Separate testStage (you + test users) from goLive (real users outside your own account/org).
- goLive must start with the CHEAPEST path to real users (e.g. unlisted public distribution, switching an app to live/production mode). Treat marketplace/app-directory LISTING as a separate, optional step and say it is optional if the sources show users can install without it. The verdict difficulty reflects the cheapest path that lets real users connect, not the optional listing; mention the listing's review in topBlocker only if it is actually required.
- whenItBreaks: include redirect_uri mismatch and "lands on the wrong page after Allow" where relevant, plus provider-specific errors from the sources.
${id.interpretation ? `- The input was "${input}"; interpretation: ${id.interpretation}. Put this in app.interpretation.` : ""}
${id.authGuess === "api_key_only" ? "- The provider may not support OAuth at all. If the sources confirm API keys only, say so plainly in the verdict, keep stages short, and explain how to get an API key." : ""}

Portal probe (plain HTTP fetch of the developer portal, no login): ${probe ? JSON.stringify(probe) : "not run"}

${src}`;
}

export async function runAgent(slug: string, input: string): Promise<void> {
  const rec: GuideRecord = (await getRun(slug)) ?? {
    slug, input, status: "running", origin: "live", events: [], guide: null, sources: [], probe: null, verify: null, error: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  Object.assign(rec, { status: "running", events: [], guide: null, error: null, input });
  const ctx: Ctx = { rec, t0: Date.now(), searches: 0, pages: 0, modelCalls: 0 };
  const spend0 = spend.usd; // approximate if two runs overlap
  try {
    await log(ctx, "identify", `Looking up "${input}"`);
    const { id, official } = await identify(ctx, input);
    if (!id.found) throw new Error(`Couldn't identify a product with a developer API for "${input}". Try the full name or the website.`);
    await log(ctx, "identify", `${id.appName}${id.interpretation ? ` (${id.interpretation})` : ""} · auth looks like ${id.authGuess} · portal ${id.developerPortal ?? "not found"}`);

    const [sources, probe] = await Promise.all([
      research(ctx, id.appName, official, id.docUrls, id.composioSlug),
      id.developerPortal ? probePortal(id.developerPortal) : Promise.resolve(null),
    ]);
    rec.sources = sources.map(({ text: _t, ...s }) => s);
    rec.probe = probe;
    if (probe) await log(ctx, "probe", probe.ok ? `Portal reachable${probe.loginWall ? ", login required" : ""}${probe.signals.length ? ` · mentions: ${probe.signals.join(", ")}` : ""}` : "Portal didn't respond to a plain fetch");
    if (!sources.some((s) => s.kind === "official")) await log(ctx, "research", "No official docs could be read; the guide will be mostly uncertain");

    await log(ctx, "write", `Writing the guide from ${sources.length} sources`);
    ctx.modelCalls++;
    let writer = "";
    const draft = await generateJson(writerPrompt(input, id, sources, probe), Guide, undefined, (m) => (writer = m));
    rec.writerModel = writer;

    const { guide, result } = verifyGuide(draft, sources);
    await log(ctx, "verify", `Checked ${result.checked} claims against the pages: ${result.confirmed} confirmed, ${result.downgraded.length} marked uncertain`);
    Object.assign(rec, { guide, verify: result, status: "done" });
  } catch (e) {
    rec.status = "failed";
    const msg = (e as Error).message;
    rec.error =
      e instanceof QuotaError
        ? "The free AI models behind the live agent are overloaded or rate-limited right now (this demo runs on free tiers). Try again in a minute, or open a library guide."
        : /abort|timeout|timed out/i.test(msg)
          ? "The free model took too long to write this guide. Press Try again; it usually works on the next run."
          : /fetch failed|ENOTFOUND|ECONNRESET/i.test(msg)
            ? "Couldn't reach the search or model service (network error). Try again in a minute."
            : msg;
  }
  rec.stats = { ms: Date.now() - ctx.t0, searches: ctx.searches, pages: ctx.pages, modelCalls: ctx.modelCalls, usd: Math.round((spend.usd - spend0) * 1000) / 1000 };
  await saveRun(rec);
}
