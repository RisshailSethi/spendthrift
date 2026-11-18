import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import ToolsView from "./view";

export const metadata: Metadata = { title: "Calculators" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ToolsView />
    </Suspense>
  );
}
