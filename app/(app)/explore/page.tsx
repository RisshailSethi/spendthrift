import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import ExploreView from "./view";

export const metadata: Metadata = { title: "Explore cards" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ExploreView />
    </Suspense>
  );
}
