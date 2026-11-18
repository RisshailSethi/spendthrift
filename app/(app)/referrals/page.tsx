import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import ReferralsView from "./view";

export const metadata: Metadata = { title: "Referrals" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ReferralsView />
    </Suspense>
  );
}
