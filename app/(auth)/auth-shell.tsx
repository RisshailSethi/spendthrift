import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { CheckIcon, MapleLeaf } from "@/components/icons";

const POINTS = [
  "Every bonus deadline and spend target in one place",
  "Eligibility checks for each Canadian bank's rules",
  "Points valued in dollars, plus redemption calculators",
  "Annual fee reminders before they post",
];

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <main className="grid grid-cols-1 min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">{title}</h1>
          <p className="mt-2 text-sm text-stone-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-sm text-stone-600">{footer}</p>
        </div>
        <p className="text-xs text-stone-400">
          <Link href="/how-to-churn" className="hover:text-stone-600">
            New to churning? Read the guide
          </Link>
        </p>
      </div>
      <div className="hidden p-3 lg:block">
        <div className="hero-beams flex h-full flex-col justify-end rounded-[28px] p-12 text-white">
          <MapleLeaf className="h-8 w-8 text-maple-400" />
          <p className="mt-6 max-w-md text-3xl font-semibold leading-tight tracking-tight">
            The churning tracker built for Canadian credit cards.
          </p>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-white/75">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10">
                  <CheckIcon size={14} />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
