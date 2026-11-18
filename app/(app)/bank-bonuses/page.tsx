import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import BankBonusesView from "./view";

export const metadata: Metadata = { title: "Bank bonuses" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <BankBonusesView />
    </Suspense>
  );
}
