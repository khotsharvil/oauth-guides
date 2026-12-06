import { getLibrary, getRun } from "@/lib/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/runs/[slug]">) {
  const { slug } = await ctx.params;
  const rec = (await getLibrary(slug)) ?? (await getRun(slug));
  if (!rec) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json(rec, { headers: { "Cache-Control": "no-store" } });
}
