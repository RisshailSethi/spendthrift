import { CONFIDENCE_LABEL, type Eligibility } from "@/lib/calc";
import { formatDate } from "@/lib/dates";

/** "Rule: Not yet verified · Source" line under an eligibility explanation. */
export function RuleSource({ elig, className }: { elig: Pick<Eligibility, "confidence" | "sourceUrl" | "lastVerified">; className?: string }) {
  return (
    <p className={className ?? "mt-1 text-[11px] leading-5 text-stone-400"}>
      Rule: {CONFIDENCE_LABEL[elig.confidence]}
      {elig.lastVerified && <> (checked {formatDate(elig.lastVerified)})</>}
      {elig.sourceUrl ? (
        <>
          {" · "}
          <a href={elig.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-600">
            Source
          </a>
        </>
      ) : (
        " · no source yet"
      )}
    </p>
  );
}
