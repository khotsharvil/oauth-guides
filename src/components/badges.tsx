import type { Guide, Label } from "@/lib/schema";

const DIFF: Record<Guide["verdict"]["difficulty"], { text: string; cls: string }> = {
  easy: { text: "Easy · minutes", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  medium: { text: "Medium · days", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  hard: { text: "Hard · weeks", cls: "bg-orange-50 text-orange-800 border-orange-200" },
  gated: { text: "Gated · may be refused", cls: "bg-red-50 text-red-800 border-red-200" },
};

export function DifficultyPill({ d }: { d: Guide["verdict"]["difficulty"] }) {
  const x = DIFF[d];
  return <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${x.cls}`}>{x.text}</span>;
}

export const LABEL: Record<Label, { text: string; cls: string }> = {
  tested: { text: "Tested", cls: "bg-emerald-100 text-emerald-900" },
  sourced: { text: "Sourced", cls: "bg-sky-100 text-sky-900" },
  community: { text: "Community", cls: "bg-violet-100 text-violet-900" },
  uncertain: { text: "Uncertain", cls: "bg-stone-200 text-stone-700" },
};

export function LabelPill({ l }: { l: Label }) {
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${LABEL[l].cls}`}>{LABEL[l].text}</span>;
}
