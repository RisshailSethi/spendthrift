import { cx } from "./ui";

const SIZES = {
  xs: "w-12 rounded-[5px] p-1",
  sm: "w-[72px] rounded-md p-1.5",
  md: "w-28 rounded-lg p-2.5",
  lg: "w-full max-w-[320px] rounded-2xl p-5",
};

function NetworkMark({ network, size }: { network: string | null; size: keyof typeof SIZES }) {
  const tiny = size === "xs" || size === "sm";
  if (network === "mastercard") {
    const d = tiny ? 7 : size === "md" ? 11 : 22;
    return (
      <span className="flex items-center" aria-label="Mastercard">
        <span className="rounded-full bg-[#eb001b]/90" style={{ width: d, height: d }} />
        <span className="rounded-full bg-[#f79e1b]/90" style={{ width: d, height: d, marginLeft: -d * 0.4 }} />
      </span>
    );
  }
  if (network === "amex") {
    return (
      <span
        className={cx(
          "rounded-sm border border-white/70 font-bold tracking-tight text-white",
          tiny ? "px-0.5 text-[5px]" : size === "md" ? "px-1 text-[7px]" : "px-1.5 text-xs"
        )}
      >
        AMEX
      </span>
    );
  }
  if (network === "visa") {
    return (
      <span className={cx("font-black italic tracking-tight text-white", tiny ? "text-[7px]" : size === "md" ? "text-[11px]" : "text-xl")}>
        VISA
      </span>
    );
  }
  return null;
}

export function CardArt({
  from,
  to,
  network,
  label,
  name,
  size = "md",
  className,
}: {
  from: string;
  to: string;
  network: string | null;
  label?: string;
  name?: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const tiny = size === "xs" || size === "sm";
  return (
    <div
      className={cx(
        "card-sheen relative flex aspect-[1.586] shrink-0 flex-col justify-between overflow-hidden text-white shadow-sm ring-1 ring-black/10",
        SIZES[size],
        className
      )}
      style={{ backgroundColor: from, backgroundImage: `linear-gradient(135deg, ${from} 0%, ${to} 100%)` }}
      aria-hidden={!name}
      aria-label={name}
    >
      <div className="flex items-start justify-between">
        {label && !tiny ? (
          <span className={cx("font-semibold uppercase tracking-wider text-white/85", size === "md" ? "text-[7px]" : "text-xs")}>
            {label}
          </span>
        ) : (
          <span />
        )}
      </div>
      {size === "lg" && (
        <div className="h-7 w-10 rounded-md bg-gradient-to-br from-amber-200 to-amber-400 opacity-90 shadow-inner" />
      )}
      {size === "lg" && name && <p className="text-sm font-medium leading-snug text-white/90">{name}</p>}
      <div className="flex items-end justify-end">
        <NetworkMark network={network} size={size} />
      </div>
    </div>
  );
}

const ISSUER_FALLBACK: Record<string, [string, string]> = {
  amex: ["#0b3b60", "#1f6f9f"],
  td: ["#1f5b37", "#3d8b4f"],
  cibc: ["#5a1424", "#a3203f"],
  rbc: ["#0b2545", "#13467d"],
  bmo: ["#0a3a66", "#1c75bc"],
  scotia: ["#5a0f12", "#b3202a"],
};

/** Gradient for a user's card: the catalog art if linked, otherwise an issuer-based fallback. */
export function artFor(catalogArt: { art_from: string; art_to: string } | undefined, issuerId: string | null): [string, string] {
  if (catalogArt) return [catalogArt.art_from, catalogArt.art_to];
  return ISSUER_FALLBACK[issuerId ?? ""] ?? ["#374151", "#6b7280"];
}
