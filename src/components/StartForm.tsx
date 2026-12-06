"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartForm({ initial = "", regenerate = false, label = "Write the guide" }: { initial?: string; regenerate?: boolean; label?: string }) {
  const router = useRouter();
  const [input, setInput] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input, regenerate }) });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "Something went wrong.");
      setBusy(false);
      return;
    }
    router.push(`/guide/${body.slug}`);
  }

  if (regenerate) {
    return (
      <form onSubmit={submit} className="inline">
        <button disabled={busy} className="text-sm underline text-[var(--muted)] hover:text-[var(--ink)] disabled:opacity-50">
          {busy ? "Starting…" : label}
        </button>
        {error && <span className="ml-2 text-sm text-red-700">{error}</span>}
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Any app name or website, e.g. Calendly, zoom.us, Pipedrive"
          className="flex-1 rounded-md border border-[var(--rule)] bg-[var(--card)] px-3 py-2.5 outline-none focus:border-[var(--ink)]"
        />
        <button disabled={busy || input.trim().length < 2} className="rounded-md bg-[var(--ink)] px-4 py-2.5 text-white disabled:opacity-40">
          {busy ? "Starting…" : label}
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
