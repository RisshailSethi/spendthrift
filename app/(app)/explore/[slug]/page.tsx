import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalog, getCatalogCard } from "@/lib/data";
import ExploreCardView from "./card-view";

export function generateStaticParams() {
  return getCatalog().map((c) => ({ slug: c.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  return { title: getCatalogCard(params.slug)?.name ?? "Card details" };
}

export default function Page({ params }: { params: { slug: string } }) {
  if (!getCatalogCard(params.slug)) notFound();
  return <ExploreCardView slug={params.slug} />;
}
