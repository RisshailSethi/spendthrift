"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadDemo, startFresh } from "@/app/(app)/settings/actions";
import { registerNavigator } from "@/lib/nav";
import { useAppData } from "@/lib/use-app-data";
import { AppNav } from "./app-nav";
import { CheckIcon, MapleLeaf } from "./icons";
import { Logo } from "./logo";
import { PageLoading } from "./page-loading";
import { buttonClass } from "./ui";

function Welcome() {
  const [name, setName] = useState("");
  return (
    <main className="flex min-h-screen flex-col px-4 py-6 sm:px-8">
      <Logo />
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-10">
        <MapleLeaf className="h-8 w-8 text-maple-500" />
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-stone-900">Welcome to SpendThrift</h1>
        <p className="mt-3 text-stone-600">
          Track your Canadian credit cards, welcome bonuses and points. There&apos;s no account to create — everything you
          enter is saved privately in this browser.
        </p>
        <form
          className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-card"
          onSubmit={(e) => {
            e.preventDefault();
            startFresh(name.trim());
          }}
        >
          <label className="label" htmlFor="welcome-name">
            What should we call you?
          </label>
          <input id="welcome-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" className="input" autoFocus />
          <button type="submit" className={buttonClass("primary", "md", "mt-4 w-full")}>
            Start tracking
          </button>
        </form>
        <div className="mt-4 rounded-2xl border border-dashed border-stone-300 p-5">
          <p className="font-medium text-stone-900">Just looking around?</p>
          <p className="mt-1 text-sm text-stone-600">Load a sample household with cards, points and credit history. You can clear it any time in Settings.</p>
          <button type="button" onClick={loadDemo} className={buttonClass("secondary", "md", "mt-4 w-full")}>
            Explore with demo data
          </button>
        </div>
        <ul className="mt-6 space-y-2 text-sm text-stone-600">
          {["No sign-up, no bank logins", "Nothing leaves your device", "Back up or move your data with a file export"].map((t) => (
            <li key={t} className="flex items-center gap-2">
              <CheckIcon size={16} className="text-brand-600" /> {t}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const data = useAppData();
  const router = useRouter();
  useEffect(() => registerNavigator((href) => router.push(href)), [router]);

  if (data && !data.onboarded) return <Welcome />;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      <AppNav name={data?.profile.name ?? ""} />
      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl">{data ? children : <PageLoading />}</div>
      </main>
    </div>
  );
}
