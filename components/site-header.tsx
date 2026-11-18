import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "./logo";
import { ArrowRightIcon } from "./icons";
import { cx } from "./ui";

const LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#offers", label: "Top offers" },
  { href: "/how-to-churn", label: "How to churn" },
];

export function SiteHeader({ dark = false }: { dark?: boolean }) {
  const user = getCurrentUser();
  return (
    <header className={cx("relative z-20", !dark && "border-b border-stone-200 bg-paper/90 backdrop-blur")}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Logo dark={dark} />
        <nav
          className={cx(
            "hidden items-center gap-1 rounded-full px-1.5 py-1 md:flex",
            dark ? "border border-white/10 bg-white/5 backdrop-blur" : "border border-stone-200 bg-white"
          )}
        >
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cx(
                "rounded-full px-3.5 py-1.5 text-sm transition",
                dark ? "text-white/70 hover:bg-white/10 hover:text-white" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/how-to-churn"
            className={cx("text-sm font-medium md:hidden", dark ? "text-white/80 hover:text-white" : "text-stone-700")}
          >
            Guide
          </Link>
          {user ? (
            <Link
              href="/dashboard"
              className={cx(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition",
                dark ? "bg-white text-ink hover:bg-white/90" : "bg-ink text-white hover:bg-stone-800"
              )}
            >
              Dashboard <ArrowRightIcon size={15} />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={cx("text-sm font-medium", dark ? "text-white/80 hover:text-white" : "text-stone-700 hover:text-stone-900")}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition",
                  dark ? "bg-white text-ink hover:bg-white/90" : "bg-ink text-white hover:bg-stone-800"
                )}
              >
                Sign up <ArrowRightIcon size={15} />
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
