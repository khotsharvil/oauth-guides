// Turns the guide's plain-language times ("10 minutes", "2-6 weeks", "none") into minutes,
// so the library can place every app on one minutes-to-months scale. Upper bound of ranges.
const UNIT: [RegExp, number][] = [
  [/^min/, 1],
  [/^h(ou)?r/, 60],
  [/^(business )?day/, 1440],
  [/^w(ee)?k/, 10080],
  [/^month/, 43200],
];

export function toMinutes(text: string | undefined): number | null {
  if (!text) return null;
  const t = text.toLowerCase();
  if (/^\s*(none|nothing|no |instant|immediate|0\b)/.test(t)) return 0;
  const m = t.match(/(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(business days?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|months?)/);
  if (m) {
    const n = parseFloat(m[2] ?? m[1]);
    const unit = UNIT.find(([re]) => re.test(m[3]));
    return unit ? n * unit[1] : null;
  }
  if (/month/.test(t)) return 3 * 43200;
  if (/week/.test(t)) return 3 * 10080;
  if (/day/.test(t)) return 3 * 1440;
  if (/hour/.test(t)) return 3 * 60;
  if (/minute/.test(t)) return 15;
  return null;
}

// Log scale from 1 minute to ~6 months.
export const SCALE_MAX = 6 * 43200;
export function position(minutes: number): number {
  const m = Math.min(Math.max(minutes, 1), SCALE_MAX);
  return Math.log(m) / Math.log(SCALE_MAX);
}

export const TICKS: [string, number][] = [
  ["minutes", 1],
  ["an hour", 60],
  ["a day", 1440],
  ["a week", 10080],
  ["a month", 43200],
  ["months", SCALE_MAX],
];

export type Timeline = { working: number; live: number | null; mayNever: boolean };

export function timeline(g: {
  verdict: { difficulty: string };
  testStage: { yourWork: string; waiting: string };
  goLive: { yourWork: string; waiting: string };
}): Timeline {
  const working = (toMinutes(g.testStage.yourWork) ?? 15) + (toMinutes(g.testStage.waiting) ?? 0);
  const liveWork = toMinutes(g.goLive.yourWork);
  const liveWait = toMinutes(g.goLive.waiting);
  const live = liveWork == null && liveWait == null ? null : working + (liveWork ?? 0) + (liveWait ?? 0);
  return { working, live, mayNever: g.verdict.difficulty === "gated" };
}
