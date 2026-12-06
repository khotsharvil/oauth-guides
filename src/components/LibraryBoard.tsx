"use client";

import Link from "next/link";
import { useState } from "react";
import type { Guide } from "@/lib/schema";
import { timeline } from "@/lib/duration";
import { DifficultyPill } from "./badges";
import { Track, TrackAxis } from "./Track";

export type BoardRow = { slug: string; name: string; guide: Guide; handChecked: boolean };

const FILTERS = [
  ["all", "All"],
  ["easy", "Easy"],
  ["medium", "Medium"],
  ["hard", "Hard"],
  ["gated", "Gated"],
] as const;

export function LibraryBoard({ rows }: { rows: BoardRow[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const shown = rows.filter((r) => filter === "all" || r.guide.verdict.difficulty === filter);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[1.375rem] font-semibold tracking-tight">The library</h2>
          <p className="mt-1 max-w-[60ch] text-[var(--muted)]">
            Every app on one clock. The dot is when it works for you and your test users; the ring is when real users can connect. A dashed line means approval may never come.
          </p>
        </div>
        <div role="group" aria-label="Filter by difficulty" className="flex gap-1 rounded-md border border-[var(--rule)] bg-[var(--card)] p-0.5 text-sm">
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              aria-pressed={filter === k}
              className={`rounded px-2.5 py-1 ${filter === k ? "bg-[var(--ink)] text-[var(--paper)]" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-[minmax(7rem,11rem)_1fr] gap-x-6 sm:grid-cols-[11rem_1fr_7.5rem]">
        <div />
        <TrackAxis />
        <div className="hidden sm:block" />
      </div>
      <ul className="border-t border-[var(--rule)]">
        {shown.map((r) => (
          <li key={r.slug} className="border-b border-[var(--rule)]">
            <Link
              href={`/guide/${r.slug}`}
              className="grid grid-cols-[minmax(7rem,11rem)_1fr] items-center gap-x-6 py-3 hover:bg-[var(--card)] focus-visible:bg-[var(--card)] sm:grid-cols-[11rem_1fr_7.5rem]"
            >
              <span className="truncate font-medium">
                {r.name}
                {r.handChecked && (
                  <span className="ml-1.5 align-middle text-xs font-normal text-[var(--go)]" title="Walked or checked against official docs by hand">
                    checked
                  </span>
                )}
              </span>
              <Track t={timeline(r.guide)} difficulty={r.guide.verdict.difficulty} />
              <span className="hidden justify-self-end sm:block">
                <DifficultyPill d={r.guide.verdict.difficulty} />
              </span>
            </Link>
          </li>
        ))}
        {shown.length === 0 && <li className="py-6 text-[var(--muted)]">No {filter} apps yet. Generate one above.</li>}
      </ul>
    </div>
  );
}
