import Link from "next/link";
import { DifficultyPill } from "@/components/badges";
import { StartForm } from "@/components/StartForm";
import { listLibrary, listRuns } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [library, runs] = await Promise.all([listLibrary(), listRuns(12)]);
  const recent = runs.filter((r) => r.status === "done" && r.guide);

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">How hard is it to get an OAuth app approved?</h1>
        <p className="text-stone-600 max-w-2xl">
          Before your agent can act in a user&apos;s Gmail, Slack or LinkedIn, you need an OAuth app the provider approves. Some take five minutes;
          some take weeks and a security audit; some may never be approved. Each guide starts with the verdict, splits <i>getting it working</i> from{" "}
          <i>going live</i>, and shows its evidence for every claim.
        </p>
        <StartForm />
        <p className="text-xs text-stone-500">An agent searches the provider&apos;s docs and forums, writes the guide, then code checks every quote against the page it came from. About a minute.</p>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500 mb-3">Library · checked by hand</h2>
        {library.length === 0 && <p className="text-sm text-stone-500">No library guides yet.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {library.map((r) => (
            <Link key={r.slug} href={`/guide/${r.slug}`} className="rounded-lg border border-stone-200 bg-white p-4 hover:border-stone-400">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{r.guide?.app.name}</span>
                {r.guide && <DifficultyPill d={r.guide.verdict.difficulty} />}
              </div>
              <p className="mt-1 text-sm text-stone-600">{r.guide?.verdict.oneLiner}</p>
            </Link>
          ))}
        </div>
      </section>

      {recent.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500 mb-3">Recently generated live</h2>
          <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
            {recent.map((r) => (
              <li key={r.slug}>
                <Link href={`/guide/${r.slug}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-stone-50">
                  <span>{r.guide!.app.name}</span>
                  <DifficultyPill d={r.guide!.verdict.difficulty} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
