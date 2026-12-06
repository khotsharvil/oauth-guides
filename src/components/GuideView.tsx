"use client";

import { useEffect, useState } from "react";
import type { Claim, Guide, GuideRecord, Label } from "@/lib/schema";
import { DifficultyPill, LabelPill, LABEL } from "./badges";
import { StartForm } from "./StartForm";

const STEPS = ["identify", "research", "probe", "write", "verify"];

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
    <article className="space-y-8">
      <section className="rounded-xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{g.app.name}: OAuth app setup</h1>
            {g.app.interpretation && <p className="mt-1 text-sm text-amber-800">Interpreted as: {g.app.interpretation}</p>}
          </div>
          <DifficultyPill d={g.verdict.difficulty} />
        </div>
        <p className="text-lg">{g.verdict.oneLiner}</p>
        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <Stat title="Get it working" a={g.testStage.yourWork} b={g.testStage.waiting} />
          <Stat title="Go live" a={g.goLive.yourWork} b={g.goLive.waiting} />
          <div className="rounded-lg bg-stone-50 p-3">
            <div className="text-xs font-semibold uppercase text-stone-500">Top blocker</div>
            <div className="mt-1">{g.verdict.topBlocker}</div>
          </div>
        </div>
        <Refs ids={g.verdict.claimIds} claims={claims} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-stone-100 pt-3 text-xs text-stone-600">
          <span>Evidence:</span>
          {(Object.keys(counts) as Label[]).map((l) => (
            <span key={l} className="flex items-center gap-1">
              <LabelPill l={l} /> {counts[l]}
            </span>
          ))}
          {rec.verify && (
            <span>
              · code checked {rec.verify.checked} quotes, {rec.verify.downgraded.length} downgraded
            </span>
          )}
          <span>
            · {rec.origin === "library" ? "library guide, checked by hand" : "generated live"}{rec.writerModel ? ` by ${rec.writerModel.split(":")[1]}` : ""} · {rec.updatedAt.slice(0, 10)}
          </span>
        </div>
        <div className="flex flex-wrap gap-4">
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="text-sm underline text-stone-600 hover:text-stone-900"
          >
            {copied ? "Link copied" : "Copy share link"}
          </button>
          <StartForm initial={rec.input} regenerate label="Regenerate live" />
        </div>
      </section>

      <Section title="Do you need your own OAuth app?">
        <p>{g.needOwnApp.text}</p>
        <Refs ids={g.needOwnApp.claimIds} claims={claims} />
      </Section>

      <Section title="What your agent does decides the difficulty">
        <div className="space-y-3">
          {g.permissions.map((p, i) => (
            <div key={i} className="rounded-lg border border-stone-200 bg-white p-3">
              <div className="font-medium">{p.agentDoes}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {p.scopes.map((s) => (
                  <code key={s} className="rounded bg-stone-100 px-1.5 py-0.5 text-xs">{s}</code>
                ))}
              </div>
              <p className="mt-1 text-sm text-stone-700">{p.impact}</p>
              <Refs ids={p.claimIds} claims={claims} />
            </div>
          ))}
        </div>
      </Section>

      <StageView title="Stage 1 · Get it working" subtitle="You and a few test users" stage={g.testStage} claims={claims} />
      <StageView title="Stage 2 · Go live" subtitle="Real users, other organisations, marketplace" stage={g.goLive} claims={claims} />

      <Section title="When it breaks">
        <div className="space-y-3">
          {g.whenItBreaks.map((w, i) => (
            <div key={i} className="rounded-lg border border-stone-200 bg-white p-3 text-sm">
              <div className="font-medium">{w.symptom}</div>
              <p className="text-stone-600">{w.meaning}</p>
              <p className="mt-1">
                <b>Fix:</b> {w.fix}
              </p>
              <Refs ids={w.claimIds} claims={claims} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Full round-trip test">
        <ol className="list-decimal pl-5 space-y-1">
          {g.roundTrip.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </Section>

      <Section title="Evidence">
        <ul className="space-y-2 text-sm">
          {g.claims.map((c) => (
            <ClaimRow key={c.id} c={c} rec={rec} />
          ))}
        </ul>
        {rec.probe && (
          <p className="mt-4 text-xs text-stone-500">
            Portal probe (plain fetch, no login) of {rec.probe.url}: {rec.probe.ok ? `HTTP ${rec.probe.status}` : "no response"}
            {rec.probe.loginWall ? ", redirects to login" : ""}
            {rec.probe.signals.length ? `; page mentions ${rec.probe.signals.join(", ")}` : ""}.
          </p>
        )}
      </Section>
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
        <b>{a}</b> your work
      </div>
      <div className="text-stone-600">{b} waiting</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function StageView({ title, subtitle, stage, claims }: { title: string; subtitle: string; stage: Guide["testStage"]; claims: Map<string, Claim> }) {
  return (
    <Section title={title}>
      <p className="-mt-2 text-sm text-stone-500">
        {subtitle} · {stage.yourWork} your work · {stage.waiting} waiting
      </p>
      {stage.requirements.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <div className="font-medium text-amber-900">You&apos;ll need</div>
          <ul className="mt-1 list-disc pl-5">
            {stage.requirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}
      <ol className="space-y-3">
        {stage.steps.map((s, i) => (
          <li key={i} className="rounded-lg border border-stone-200 bg-white p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="font-medium">
                {i + 1}. {s.title}
              </div>
              <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${s.who === "agent" ? "bg-indigo-100 text-indigo-900" : "bg-stone-900 text-white"}`}>
                {s.who === "agent" ? "Agent can do" : "You take over"}
              </span>
            </div>
            <p className="mt-1 text-sm text-stone-700 whitespace-pre-line">{s.detail}</p>
            {s.link && (
              <a href={s.link} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm text-sky-800 underline break-all">
                {s.link}
              </a>
            )}
            <Refs ids={s.claimIds} claims={claims} />
          </li>
        ))}
      </ol>
    </Section>
  );
}

function Refs({ ids, claims }: { ids: string[]; claims: Map<string, Claim> }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = ids.map((id) => claims.get(id)).filter((c): c is Claim => !!c);
  if (!list.length) return null;
  const sel = list.find((c) => c.id === open);
  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-1">
        {list.map((c) => (
          <button
            key={c.id}
            onClick={() => setOpen(open === c.id ? null : c.id)}
            className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${LABEL[c.label].cls} ${open === c.id ? "ring-1 ring-stone-500" : ""}`}
          >
            {LABEL[c.label].text} {c.id}
          </button>
        ))}
      </div>
      {sel && (
        <div className="mt-2 rounded-md border border-stone-200 bg-stone-50 p-2.5 text-xs space-y-1">
          <div>{sel.text}</div>
          {sel.quote && sel.label !== "uncertain" && <blockquote className="border-l-2 border-stone-300 pl-2 italic text-stone-600">&ldquo;{sel.quote}&rdquo;</blockquote>}
          {sel.note && <div className="text-stone-500">{sel.note}</div>}
        </div>
      )}
    </div>
  );
}

function ClaimRow({ c, rec }: { c: Claim; rec: GuideRecord }) {
  const src = rec.sources.find((s) => s.id === c.sourceId);
  return (
    <li className="rounded-md border border-stone-200 bg-white p-2.5">
      <div className="flex items-start gap-2">
        <span className="font-mono text-xs text-stone-400 pt-0.5">{c.id}</span>
        <LabelPill l={c.label} />
        <span>{c.text}</span>
      </div>
      {c.quote && c.label !== "uncertain" && <blockquote className="mt-1 ml-8 border-l-2 border-stone-300 pl-2 text-xs italic text-stone-600">&ldquo;{c.quote}&rdquo;</blockquote>}
      {c.note && <div className="mt-1 ml-8 text-xs text-stone-500">{c.note}</div>}
      {src && (
        <a href={src.url} target="_blank" rel="noreferrer" className="mt-1 ml-8 block text-xs text-sky-800 underline break-all">
          {src.title || src.url}
        </a>
      )}
    </li>
  );
}
