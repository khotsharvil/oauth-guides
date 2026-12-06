import type { Guide, Source, VerifyResult } from "./schema";

// Code, not a model, decides whether a claim keeps its "sourced" label.
// A claim survives only if its quote is really on the page we fetched and any number it states is in that quote.

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // markdown links -> text
    // Markdown emphasis/code marks vanish when a model quotes rendered text; drop them on both sides.
    .replace(/[*_`]/g, "")
    .replace(/[#>|]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ ([:;,.!?)])/g, "$1")
    .replace(/\( /g, "(")
    .trim();
}

// Standalone numbers only: the "2" in "OAuth2", "3LO" or "S256" is part of a name, not a claim.
function numbersIn(s: string): string[] {
  return (s.match(/(?<![A-Za-z\d])\d+(?:[.,]\d+)?(?![A-Za-z\d])/g) ?? []).map((n) => n.replace(",", ""));
}

export function verifyGuide(guide: Guide, sources: Source[]): { guide: Guide; result: VerifyResult } {
  const byId = new Map(sources.map((s) => [s.id, s]));
  const normText = new Map(sources.map((s) => [s.id, normalize(s.text)]));
  const downgraded: VerifyResult["downgraded"] = [];
  let checked = 0;

  const claims = guide.claims.map((c) => {
    const fail = (reason: string) => {
      downgraded.push({ id: c.id, reason });
      return { ...c, label: "uncertain" as const, note: [c.note, `Verifier: ${reason}`].filter(Boolean).join(" ") };
    };
    if (c.label === "uncertain") return c;
    checked++;
    if (c.label === "tested") return fail("the agent cannot mark its own claims as tested; only human walks can");
    if (!c.sourceId || !c.quote) return fail("no source or quote given");
    const src = byId.get(c.sourceId);
    if (!src) return fail(`source ${c.sourceId} was never fetched`);
    const q = normalize(c.quote);
    if (q.length < 12) return fail("quote too short to check");
    if (!normText.get(src.id)!.includes(q)) return fail(`quote not found on ${src.url}`);
    const missing = numbersIn(c.text).filter((n) => !numbersIn(c.quote!).includes(n));
    if (missing.length) return fail(`number(s) ${missing.join(", ")} in the claim are not in the quote`);
    if (c.label === "community" && src.kind !== "community") return { ...c, label: "sourced" as const };
    if (c.label === "sourced" && src.kind === "community") return { ...c, label: "community" as const };
    return c;
  });

  // Drop references to claims that do not exist, so the UI never shows a dangling badge.
  const ids = new Set(claims.map((c) => c.id));
  const keep = (xs: string[]) => xs.filter((x) => ids.has(x));
  const fixStage = (st: Guide["testStage"]) => ({ ...st, steps: st.steps.map((s) => ({ ...s, claimIds: keep(s.claimIds) })) });

  // A label conflict only counts if code finds each name in some fetched page, and at least two survive.
  const labelConflicts = (guide.labelConflicts ?? [])
    .map((lc) => ({
      ...lc,
      variants: lc.variants.filter((v) => v.trim().length > 2 && [...normText.values()].some((t) => t.includes(normalize(v)))),
    }))
    .filter((lc) => new Set(lc.variants.map(normalize)).size >= 2);

  return {
    guide: {
      ...guide,
      claims,
      labelConflicts,
      verdict: { ...guide.verdict, claimIds: keep(guide.verdict.claimIds) },
      needOwnApp: { ...guide.needOwnApp, claimIds: keep(guide.needOwnApp.claimIds) },
      permissions: guide.permissions.map((p) => ({ ...p, claimIds: keep(p.claimIds) })),
      testStage: fixStage(guide.testStage),
      goLive: fixStage(guide.goLive),
      whenItBreaks: guide.whenItBreaks.map((w) => ({ ...w, claimIds: keep(w.claimIds) })),
    },
    result: { checked, confirmed: checked - downgraded.length, downgraded },
  };
}
