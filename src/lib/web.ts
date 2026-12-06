// Search (Tavily) and page fetching. The agent keeps its own copy of every page it reads,
// so the verifier can check quotes against exactly what the writer saw.

export type SearchHit = { url: string; title: string; content: string };

export async function search(query: string, maxResults = 6): Promise<SearchHit[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error("TAVILY_API_KEY is not set");
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, max_results: maxResults, search_depth: "basic" }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Tavily search ${res.status}`);
  const body = await res.json();
  return (body.results ?? []).map((r: SearchHit) => ({ url: r.url, title: r.title, content: r.content }));
}

// Tavily extract handles JS-heavy docs sites; plain fetch is the fallback.
export async function extract(urls: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!urls.length) return out;
  try {
    const res = await fetch("https://api.tavily.com/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
      body: JSON.stringify({ urls, extract_depth: "basic" }),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.ok) {
      const body = await res.json();
      for (const r of body.results ?? []) if (r.raw_content) out.set(r.url, r.raw_content);
    }
  } catch {
    // fall through to plain fetch
  }
  await Promise.all(
    urls
      .filter((u) => !out.has(u))
      .map(async (u) => {
        try {
          const res = await fetch(u, { signal: AbortSignal.timeout(15_000), headers: { "User-Agent": UA } });
          if (res.ok) out.set(u, htmlToText(await res.text()));
        } catch {
          // unreachable page: simply not a source
        }
      }),
  );
  return out;
}

export const UA = "Mozilla/5.0 (compatible; OAuthGuideAgent/1.0; +https://github.com/khotsharvil/oauth-guides)";

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// Registrable-ish root: developer.calendly.com -> calendly.com
export function rootDomain(host: string): string {
  const parts = host.split(".");
  return parts.length <= 2 ? host : parts.slice(-2).join(".");
}
