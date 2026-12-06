import { notFound } from "next/navigation";
import { GuideView } from "@/components/GuideView";
import { getLibrary, getRun } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/guide/[slug]">) {
  const { slug } = await params;
  const rec = (await getLibrary(slug)) ?? (await getRun(slug));
  return { title: rec?.guide ? `${rec.guide.app.name} OAuth setup guide` : "OAuth setup guide" };
}

export default async function GuidePage({ params }: PageProps<"/guide/[slug]">) {
  const { slug } = await params;
  const rec = (await getLibrary(slug)) ?? (await getRun(slug));
  if (!rec) notFound();
  return <GuideView key={rec.updatedAt} initial={rec} />;
}
