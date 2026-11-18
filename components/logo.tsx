import Link from "next/link";
import { cx } from "./ui";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span className={cx("relative inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 shadow-sm", className)}>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
        <rect x="3" y="6" width="18" height="12.5" rx="2.5" fill="none" stroke="white" strokeWidth="1.8" />
        <path d="M3 10.2h18" stroke="white" strokeWidth="1.8" />
        <path d="M6.5 15h4" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-maple-500" />
    </span>
  );
}

export function Logo({ href = "/", dark = false }: { href?: string; dark?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="SpendThrift home">
      <LogoMark />
      <span className={cx("text-lg font-semibold tracking-tight", dark ? "text-white" : "text-stone-900")}>SpendThrift</span>
    </Link>
  );
}
