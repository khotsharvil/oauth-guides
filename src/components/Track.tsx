import { position, TICKS, type Timeline } from "@/lib/duration";

const TONE: Record<string, string> = {
  easy: "var(--go)",
  medium: "var(--wait)",
  hard: "var(--wait)",
  gated: "var(--stop)",
};

// The approval track: dot = working with test users, ring = live for real users.
export function Track({ t, difficulty, large = false }: { t: Timeline; difficulty: string; large?: boolean }) {
  const a = position(t.working) * 100;
  const b = t.live == null ? null : Math.max(position(t.live) * 100, a);
  const tone = TONE[difficulty] ?? "var(--muted)";
  const h = large ? "h-6" : "h-4";
  return (
    <div className={`relative ${h} w-full`} aria-hidden>
      <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--rule)]" />
      {TICKS.slice(1, -1).map(([, m]) => (
        <div key={m} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-[var(--rule)]" style={{ left: `${position(m) * 100}%` }} />
      ))}
      {b != null && <div className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full" style={{ left: `${a}%`, width: `${b - a}%`, background: tone, opacity: 0.35 }} />}
      {t.mayNever && (
        <div
          className="absolute top-1/2 h-0 -translate-y-1/2 border-t-[3px] border-dashed"
          style={{ left: `${b ?? a}%`, right: 0, borderColor: "var(--stop)", opacity: 0.5 }}
        />
      )}
      {b != null && (
        <span
          className={`absolute top-1/2 ${large ? "size-4 border-[3px]" : "size-3 border-2"} -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--paper)]`}
          style={{ left: `${b}%`, borderColor: tone }}
        />
      )}
      {/* Drawn after the ring so it stays visible when working and live happen at the same time. */}
      <span className={`absolute top-1/2 ${large ? "size-2.5" : "size-1.5"} -translate-x-1/2 -translate-y-1/2 rounded-full`} style={{ left: `${a}%`, background: "var(--ink)" }} />
      {t.mayNever && <span className="absolute right-0 top-1/2 -translate-y-1/2 pl-1 text-xs font-semibold" style={{ color: "var(--stop)" }}>?</span>}
    </div>
  );
}

export function TrackAxis() {
  return (
    <div className="relative h-5 w-full text-xs text-[var(--muted)]">
      {TICKS.map(([label, m], i) => (
        <span
          key={label}
          className="absolute top-0 whitespace-nowrap"
          style={{ left: `${position(m) * 100}%`, transform: i === 0 ? "none" : i === TICKS.length - 1 ? "translateX(-100%)" : "translateX(-50%)" }}
        >
          {label}
        </span>
      ))}
    </div>
  );
}
