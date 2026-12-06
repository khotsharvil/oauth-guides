import type { Guide, Label } from "@/lib/schema";

const DIFF: Record<Guide["verdict"]["difficulty"], { text: string; color: string }> = {
  easy: { text: "Easy", color: "var(--go)" },
  medium: { text: "Medium", color: "var(--wait)" },
  hard: { text: "Hard", color: "#c2410c" },
  gated: { text: "Gated", color: "var(--stop)" },
};

export function DifficultyPill({ d }: { d: Guide["verdict"]["difficulty"] }) {
  const x = DIFF[d];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm font-medium" style={{ color: x.color, borderColor: x.color }}>
      <span className="size-1.5 rounded-full" style={{ background: x.color }} />
      {x.text}
    </span>
  );
}

export const LABEL: Record<Label, { text: string; cls: string }> = {
  tested: { text: "Tested", cls: "bg-[#dff1ea] text-[#0b5c4a]" },
  sourced: { text: "Sourced", cls: "bg-[#e3ecf5] text-[#1e4a75]" },
  community: { text: "Community", cls: "bg-[#efe8f6] text-[#55307a]" },
  uncertain: { text: "Uncertain", cls: "bg-[#ececea] text-[#4a4f55]" },
};

export function LabelPill({ l }: { l: Label }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${LABEL[l].cls}`}>{LABEL[l].text}</span>;
}
