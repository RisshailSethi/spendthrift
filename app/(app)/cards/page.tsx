import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import CardsView from "./view";

export const metadata: Metadata = { title: "My cards" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <CardsView />
    </Suspense>
  );
}
