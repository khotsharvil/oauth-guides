import { LibraryBoard, type BoardRow } from "@/components/LibraryBoard";
import { StartForm } from "@/components/StartForm";
import { listLibrary, listRuns } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [library, runs] = await Promise.all([listLibrary(), listRuns(80)]);

  // Hand-checked guides first claim their app; agent-written guides fill in the rest (one per app).
  const rows: BoardRow[] = [];
  const seen = new Set<string>();
  for (const r of [...library, ...runs]) {
    if (r.status !== "done" || !r.guide) continue;
    const key = r.guide.app.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ slug: r.slug, name: r.guide.app.name, guide: r.guide, handChecked: r.origin === "library" });
  }
  const order = { easy: 0, medium: 1, hard: 2, gated: 3 } as const;
  rows.sort((a, b) => order[a.guide.verdict.difficulty] - order[b.guide.verdict.difficulty] || a.name.localeCompare(b.name));

  return (
    <div className="space-y-16">
      <section className="max-w-3xl">
        <h1 className="text-[2.5rem] font-semibold leading-[1.1] tracking-[-0.02em] sm:text-[2.75rem]">How long until your agent can act in someone&apos;s account?</h1>
        <p className="mt-4 max-w-[62ch] text-[1.0625rem] text-[var(--muted)]">
          Some OAuth apps work in five minutes. Some need weeks of review and a paid security audit. Some may never be approved. Type any app and an agent reads its developer docs,
          writes the setup guide, and checks every quote against the page it came from. About a minute.
        </p>
        <div className="mt-6">
          <StartForm />
        </div>
      </section>

      <section>
        <LibraryBoard rows={rows} />
      </section>
    </div>
  );
}
