import Link from "next/link";
import { LogoMark } from "./logo";
import { MapleLeaf } from "./icons";

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto grid grid-cols-1 max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-lg font-semibold tracking-tight">SpendThrift</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-stone-500">
            A churning tracker for Canadian credit cards: welcome bonuses, deadlines, annual fees, points and credit health in one place.
          </p>
          <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-stone-500">
            <MapleLeaf className="h-3.5 w-3.5 text-maple-500" /> Made for Canadian cards
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-stone-900">Product</p>
          <ul className="mt-3 space-y-2 text-sm text-stone-600">
            <li><Link href="/#how-it-works" className="hover:text-stone-900">How it works</Link></li>
            <li><Link href="/#features" className="hover:text-stone-900">Features</Link></li>
            <li><Link href="/#offers" className="hover:text-stone-900">Top offers</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-stone-900">Learn</p>
          <ul className="mt-3 space-y-2 text-sm text-stone-600">
            <li><Link href="/how-to-churn" className="hover:text-stone-900">How to churn</Link></li>
            <li><Link href="/how-to-churn#bank-rules" className="hover:text-stone-900">Bank rules</Link></li>
            <li><Link href="/how-to-churn#glossary" className="hover:text-stone-900">Glossary</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-stone-100">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs leading-5 text-stone-500 sm:px-6">
          © {new Date().getFullYear()} SpendThrift. Not affiliated with any bank or card issuer. Card offers change often, so confirm the
          current terms with the issuer before you apply. Nothing here is financial advice.
        </p>
      </div>
    </footer>
  );
}
