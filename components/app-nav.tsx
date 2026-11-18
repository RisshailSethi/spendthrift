"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./logo";
import {
  BankIcon,
  BookIcon,
  CalculatorIcon,
  CardIcon,
  CoinsIcon,
  CompassIcon,
  GaugeIcon,
  GiftIcon,
  HomeIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  XIcon,
} from "./icons";
import { cx } from "./ui";

const MAIN = [
  { href: "/dashboard", label: "Dashboard", icon: HomeIcon },
  { href: "/cards", label: "My cards", icon: CardIcon },
  { href: "/explore", label: "Explore cards", icon: CompassIcon },
  { href: "/points", label: "Points", icon: CoinsIcon },
  { href: "/tools", label: "Calculators", icon: CalculatorIcon },
  { href: "/credit", label: "Credit health", icon: GaugeIcon },
  { href: "/bank-bonuses", label: "Bank bonuses", icon: BankIcon },
  { href: "/referrals", label: "Referrals", icon: GiftIcon },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const item = (l: (typeof MAIN)[number]) => {
    const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
    return (
      <Link
        key={l.href}
        href={l.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cx(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
          active ? "bg-white text-stone-900 shadow-sm ring-1 ring-stone-200" : "text-stone-600 hover:bg-stone-200/50 hover:text-stone-900"
        )}
      >
        <l.icon size={18} className={active ? "text-brand-700" : "text-stone-400"} />
        {l.label}
      </Link>
    );
  };
  return (
    <nav className="space-y-1">
      {MAIN.map(item)}
      <div className="my-3 border-t border-stone-200" />
      {item({ href: "/settings", label: "Settings", icon: SettingsIcon })}
      <Link
        href="/how-to-churn"
        onClick={onNavigate}
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-stone-600 transition hover:bg-stone-200/50 hover:text-stone-900"
      >
        <BookIcon size={18} className="text-stone-400" />
        How to churn
      </Link>
    </nav>
  );
}

function UserBox({ name, email, logout }: { name: string; email: string; logout: () => Promise<void> }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
        {name.slice(0, 1).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-900">{name}</p>
        <p className="truncate text-xs text-stone-500">{email}</p>
      </div>
      <form action={logout}>
        <button type="submit" className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700" aria-label="Log out" title="Log out">
          <LogOutIcon size={16} />
        </button>
      </form>
    </div>
  );
}

export function AppNav({ name, email, logout }: { name: string; email: string; logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-stone-200 bg-stone-100/70 px-4 py-5 lg:flex">
        <div className="px-2">
          <Logo href="/dashboard" />
        </div>
        <div className="mt-8 flex-1 overflow-y-auto">
          <NavList />
        </div>
        <UserBox name={name} email={email} logout={logout} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 text-stone-700 hover:bg-stone-200/60"
          aria-label="Open menu"
          aria-expanded={open}
        >
          <MenuIcon size={22} />
        </button>
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-stone-950/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col bg-stone-100 px-4 py-5 shadow-xl">
            <div className="flex items-center justify-between px-2">
              <span className="text-sm font-semibold text-stone-500">Menu</span>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200" aria-label="Close menu">
                <XIcon size={20} />
              </button>
            </div>
            <div className="mt-4 flex-1 overflow-y-auto">
              <NavList onNavigate={() => setOpen(false)} />
            </div>
            <UserBox name={name} email={email} logout={logout} />
          </div>
        </div>
      )}
    </>
  );
}
