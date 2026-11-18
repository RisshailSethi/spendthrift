import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import CardDetailView from "./view";

export const metadata: Metadata = { title: "Card details" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <CardDetailView />
    </Suspense>
  );
}
