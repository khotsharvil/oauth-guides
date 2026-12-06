"use client";

import { useEffect, useState } from "react";
import type { Claim, Guide, GuideRecord, Label } from "@/lib/schema";
import { DifficultyPill, LabelPill, LABEL } from "./badges";
import { StartForm } from "./StartForm";

const STEPS = ["identify", "research", "probe", "write", "verify"];

// Layout rule: the verdict and the step titles are always visible; everything else is one click away.
export function GuideView({ initial }: { initial: GuideRecord }) {
  const [rec, setRec] = useState(initial);
  const [copied, setCopied] = useState(false);

  // Poll while the agent runs on the server; the run does not depend on this tab staying open.
  useEffect(() => {
    if (rec.status !== "running") return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/runs/${rec.slug}`, { cache: "no-store" });
      if (res.ok) setRec(await res.json());
    }, 1500);
    return () => clearInterval(t);
  }, [rec.slug, rec.status]);

  const g = rec.guide;
  if (!g) return <Progress rec={rec} />;

  const claims = new Map(g.claims.map((c) => [c.id, c]));
  const counts = g.claims.reduce<Record<Label, number>>((a, c) => ({ ...a, [c.label]: a[c.label] + 1 }), { tested: 0, sourced: 0, community: 0, uncertain: 0 });

  return (
    <article className="space-y-6">
      <section className="rounded-xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{g.app.name}</h1>
            {g.app.interpretation && <p className="mt-1 text-sm text-amber-800">Interpreted as: {g.app.interpretation}</p>}
          </div>
          <DifficultyPill d={g.verdict.difficulty} />
        </div>
        <p className="text-lg leading-snug">{g.verdict.oneLiner}</p>
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <Stat title="Get it working" a={g.testStage.yourWork} b={g.testStage.waiting} />
          <Stat title="Go live" a={g.goLive.yourWork} b={g.goLive.waiting} />
          <div className="rounded-lg bg-amber-50 p-3">
            <div className="text-xs font-semibold uppercase text-amber-800">Watch out for</div>
            <div className="mt-1 text-stone-800">{g.verdict.topBlocker}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-stone-500">
          {(Object.keys(counts) as Label[])
            .filter((l) => counts[l] > 0)
            .map((l) => (
              <span key={l} className="flex items-center gap-1">
                <LabelPill l={l} /> {counts[l]}
              </span>
            ))}
          <span>
            {rec.origin === "library" ? "Checked by hand" : "Generated live"}
            {rec.writerModel ? ` · ${rec.writerModel.split(":")[1]}` : ""}{rec.stats?.usd ? ` · $${rec.stats.usd.toFixed(2)}` : ""}{rec.stats?.ms ? ` · ${Math.round(rec.stats.ms / 1000)}s` : ""} · {rec.updatedAt.slice(0, 10)}
          </span>
          <span className="flex-1" />
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="underline hover:text-stone-900"
          >
            {copied ? "Link copied" : "Copy link"}
          </button>
          <StartForm initial={rec.input} regenerate label="Regenerate live" />
        </div>
      </section>

      {(g.labelConflicts ?? []).length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <div className="font-medium text-amber-900">Sources disagree on some labels: check your screen</div>
          <ul className="mt-1 space-y-0.5 text-amber-900">
            {g.labelConflicts!.map((lc, i) => (
              <li key={i}>
                {lc.thing}: {lc.variants.map((v) => `"${v}"`).join(" vs ")}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-amber-800">Dashboards get redesigned and docs lag behind. Each name above was found by code in a page we read.</p>
        </div>
      )}

      <StageView n={1} title="Get it working" who="you and a few test users" stage={g.testStage} claims={claims} />
      <StageView n={2} title="Go live" who="real users outside your account" stage={g.goLive} claims={claims} />

      <div className="space-y-2">
        <Fold title="Do you need your own OAuth app?">
          <p>{g.needOwnApp.text}</p>
          <Refs ids={g.needOwnApp.claimIds} claims={claims} />
        </Fold>
        <Fold title="Which permissions? What your agent does decides the difficulty" count={g.permissions.length}>
          <ul className="divide-y divide-stone-100">
            {g.permissions.map((p, i) => (
              <li key={i} className="py-2">
                <div className="font-medium">{p.agentDoes}</div>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {p.scopes.map((s) => (
                    <code key={s} className="rounded bg-stone-100 px-1.5 py-0.5 text-xs">{s}</code>
                  ))}
                </div>
                <p className="mt-1 text-stone-700">{p.impact}</p>
                <Refs ids={p.claimIds} claims={claims} />
              </li>
            ))}
          </ul>
        </Fold>
        <Fold title="When it breaks" count={g.whenItBreaks.length}>
          <ul className="divide-y divide-stone-100">
            {g.whenItBreaks.map((w, i) => (
              <li key={i} className="py-2">
                <div className="font-medium">{w.symptom}</div>
                <p className="text-stone-600">{w.meaning}</p>
                <p className="mt-0.5">
                  <b>Fix:</b> {w.fix}
                </p>
                <Refs ids={w.claimIds} claims={claims} />
              </li>
            ))}
          </ul>
        </Fold>
        <Fold title="Test the full round trip">
          <ol className="list-decimal pl-5 space-y-1">
            {g.roundTrip.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </Fold>
        <Fold title="Why this verdict">
          <Refs ids={g.verdict.claimIds} claims={claims} open />
        </Fold>
        <Fold title="All evidence" count={g.claims.length}>
          <ul className="space-y-2">
            {g.claims.map((c) => (
              <ClaimRow key={c.id} c={c} rec={rec} />
            ))}
          </ul>
          {rec.verify && (
            <p className="mt-3 text-xs text-stone-500">
              Code checked {rec.verify.checked} quotes against the pages they came from; {rec.verify.downgraded.length} didn&apos;t match and were marked Uncertain.
            </p>
          )}
          {rec.probe && (
            <p className="mt-1 text-xs text-stone-500">
              Portal probe (plain fetch, no login) of {rec.probe.url}: {rec.probe.ok ? `HTTP ${rec.probe.status}` : "no response"}
              {rec.probe.loginWall ? ", redirects to login" : ""}
              {rec.probe.signals.length ? `; page mentions ${rec.probe.signals.join(", ")}` : ""}.
            </p>
          )}
        </Fold>
      </div>
    </article>
  );
}

function Progress({ rec }: { rec: GuideRecord }) {
  const last = rec.events.at(-1)?.step ?? "identify";
  const next = STEPS[Math.min(STEPS.indexOf(last) + 1, STEPS.length - 1)];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{rec.status === "failed" ? "Couldn't finish this guide" : `Investigating "${rec.input}"…`}</h1>
      <ol className="space-y-2">
        {rec.events.map((e, i) => (
          <li key={i} className="flex gap-3 text-sm">
            <span className="w-20 shrink-0 font-mono text-xs uppercase text-stone-400 pt-0.5">{e.step}</span>
            <span>{e.message}</span>
          </li>
        ))}
        {rec.status === "running" && (
          <li className="flex gap-3 text-sm text-stone-500">
            <span className="w-20 shrink-0 font-mono text-xs uppercase pt-0.5">{next}</span>
            <span className="animate-pulse">working…</span>
          </li>
        )}
      </ol>
      {rec.status === "failed" && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {rec.error}
          <div className="mt-2">
            <StartForm initial={rec.input} regenerate label="Try again" />
          </div>
        </div>
      )}
      <p className="text-xs text-stone-500">You can share this page now. It fills in when the agent finishes, even if you close the tab.</p>
    </div>
  );
}

function Stat({ title, a, b }: { title: string; a: string; b: string }) {
  return (
    <div className="rounded-lg bg-stone-50 p-3">
      <div className="text-xs font-semibold uppercase text-stone-500">{title}</div>
      <div className="mt-1">
        <b>{a}</b> of your work
      </div>
      <div className="text-stone-600">Waiting: {b}</div>
    </div>
  );
}

function Fold({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <details className="group rounded-lg border border-stone-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-medium">
        <span>
          {title}
          {count !== undefined && <span className="ml-2 text-sm font-normal text-stone-400">{count}</span>}
        </span>
        <span className="text-stone-400 transition group-open:rotate-90">›</span>
      </summary>
      <div className="border-t border-stone-100 px-4 py-3 text-sm">{children}</div>
    </details>
  );
}

function StageView({ n, title, who, stage, claims }: { n: number; title: string; who: string; stage: Guide["testStage"]; claims: Map<string, Claim> }) {
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">
          {n}. {title} <span className="text-sm font-normal text-stone-500">· {who}</span>
        </h2>
      </div>
      {stage.requirements.length > 0 && (
        <p className="text-sm text-stone-600">
          <span className="font-medium text-stone-800">You&apos;ll need:</span> {stage.requirements.join(" · ")}
        </p>
      )}
      <ol className="rounded-lg border border-stone-200 bg-white divide-y divide-stone-100">
        {stage.steps.map((s, i) => (
          <li key={i}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                <span className="w-5 shrink-0 text-sm text-stone-400">{i + 1}</span>
                <span className="flex-1">{s.title}</span>
                <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${s.who === "agent" ? "bg-indigo-100 text-indigo-900" : "bg-stone-900 text-white"}`}>
                  {s.who === "agent" ? "Agent can do" : "You"}
                </span>
                <span className="text-stone-400 transition group-open:rotate-90">›</span>
              </summary>
              <div className="px-4 pb-3 pl-12 text-sm text-stone-700">
                <p className="whitespace-pre-line">{s.detail.replace(/\s*\((labels|label) from (LinkedIn's )?docs[^)]*\)\.?/i, "")}</p>
                <p className="mt-1 text-xs text-stone-500">
                  {s.claimIds.some((id) => claims.get(id)?.label === "tested")
                    ? "Walked by hand: labels match the live screens on the date shown."
                    : "Labels from documentation, not walked: the live screen may differ."}
                </p>
                {s.link && s.link !== stage.steps[i - 1]?.link && (
                  <a href={s.link} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sky-800 underline break-all">
                    {s.link}
                  </a>
                )}
                <Refs ids={s.claimIds} claims={claims} />
              </div>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Refs({ ids, claims, open: showAll = false }: { ids: string[]; claims: Map<string, Claim>; open?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = ids.map((id) => claims.get(id)).filter((c): c is Claim => !!c);
  if (!list.length) return null;
  if (showAll) {
    return (
      <ul className="space-y-2">
        {list.map((c) => (
          <li key={c.id}>
            <ClaimDetail c={c} />
          </li>
        ))}
      </ul>
    );
  }
  // One chip per label ("Sourced · 4"), not one per claim; clicking shows that label's claims.
  const labels = [...new Set(list.map((c) => c.label))];
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-1">
        {labels.map((l) => {
          const n = list.filter((c) => c.label === l).length;
          return (
            <button
              key={l}
              onClick={() => setOpen(open === l ? null : l)}
              className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${LABEL[l].cls} ${open === l ? "ring-1 ring-stone-500" : ""}`}
            >
              {LABEL[l].text}
              {n > 1 ? ` · ${n}` : ""}
            </button>
          );
        })}
      </div>
      {open && (
        <div className="mt-2 space-y-2">
          {list
            .filter((c) => c.label === open)
            .map((c) => (
              <ClaimDetail key={c.id} c={c} />
            ))}
        </div>
      )}
    </div>
  );
}

function ClaimDetail({ c }: { c: Claim }) {
  return (
    <div className="rounded-md border border-stone-200 bg-stone-50 p-2.5 text-xs space-y-1">
      <div className="flex items-start gap-2">
        <LabelPill l={c.label} />
        <span>{c.text}</span>
      </div>
      {c.quote && c.label !== "uncertain" && <blockquote className="border-l-2 border-stone-300 pl-2 italic text-stone-600">&ldquo;{c.quote}&rdquo;</blockquote>}
      {c.note && <div className="text-stone-500">{c.note}</div>}
    </div>
  );
}

function ClaimRow({ c, rec }: { c: Claim; rec: GuideRecord }) {
  const src = rec.sources.find((s) => s.id === c.sourceId);
  return (
    <li className="rounded-md border border-stone-200 p-2.5">
      <div className="flex items-start gap-2">
        <LabelPill l={c.label} />
        <span>{c.text}</span>
      </div>
      {c.quote && c.label !== "uncertain" && <blockquote className="mt-1 border-l-2 border-stone-300 pl-2 text-xs italic text-stone-600">&ldquo;{c.quote}&rdquo;</blockquote>}
      {c.note && <div className="mt-1 text-xs text-stone-500">{c.note}</div>}
      {src && (
        <a href={src.url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-sky-800 underline break-all">
          {src.title || src.url}
        </a>
      )}
    </li>
  );
}
