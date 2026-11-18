import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import CreditView from "./view";

export const metadata: Metadata = { title: "Credit health" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <CreditView />
    </Suspense>
  );
}
