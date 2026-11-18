import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import PointsView from "./view";

export const metadata: Metadata = { title: "Points" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <PointsView />
    </Suspense>
  );
}
