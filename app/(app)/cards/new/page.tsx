import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import NewCardView from "./view";

export const metadata: Metadata = { title: "Add a card" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <NewCardView />
    </Suspense>
  );
}
