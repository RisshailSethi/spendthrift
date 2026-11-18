"use client";

import { useSearchParams } from "next/navigation";
import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { CardForm, type CardFormValues } from "@/components/card-form";
import { CatalogPicker } from "@/components/catalog-picker";
import { ArrowLeftIcon } from "@/components/icons";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { milestonesFromCatalog } from "@/lib/calc";
import { getCatalog, getCatalogCard, getIssuers, getPlayers, getPrograms } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { money, programAmount } from "@/lib/format";
import type { CardStatus } from "@/lib/types";
import { saveCard } from "../actions";

const STATUSES: CardStatus[] = ["planned", "pending", "active", "closed", "denied"];

export default function NewCardView() {
  const data = useAppData();
  const searchParams = Object.fromEntries(useSearchParams().entries()) as Record<string, string | undefined>;
  if (!data) return <PageLoading />;
  const user = requireUser();
  const issuers = getIssuers();
  const programs = getPrograms();
  const players = getPlayers(user.id);
  const status = STATUSES.includes(searchParams.status as CardStatus) ? (searchParams.status as CardStatus) : "active";

  if (!searchParams.card) {
    const programMap = new Map(programs.map((p) => [p.id, p]));
    const issuerMap = new Map(issuers.map((i) => [i.id, i]));
    const cards = getCatalog().map((c) => ({
      slug: c.slug,
      name: c.name,
      issuer: issuerMap.get(c.issuer_id)?.name ?? c.issuer_id,
      issuerId: c.issuer_id,
      network: c.network,
      art: [c.art_from, c.art_to] as [string, string],
      fee: c.annual_fee > 0 ? `${money(c.annual_fee)}/yr${c.first_year_waived ? " (yr 1 free)" : ""}` : "No fee",
      bonus: c.bonus_points > 0 ? `up to ${programAmount(c.bonus_points, programMap.get(c.program_id))}` : "No bonus",
    }));
    const usedIssuers = issuers.filter((i) => cards.some((c) => c.issuerId === i.id));
    return (
      <>
        <BackLink />
        <PageHeader title="Add a card" description="Pick the card from our Canadian catalog and its bonus, fees and earn rates fill in for you." />
        <CatalogPicker cards={cards} issuers={usedIssuers.map((i) => ({ id: i.id, name: i.name }))} status={searchParams.status} />
      </>
    );
  }

  const isCustom = searchParams.card === "custom";
  const catalog = isCustom ? null : getCatalogCard(searchParams.card);
  if (!isCustom && !catalog) return <p className="text-sm text-stone-600">That card isn&apos;t in the catalog. <a className="font-medium text-brand-700" href="./">Choose another card</a>.</p>;

  const values: CardFormValues = {
    catalog_slug: catalog?.slug ?? null,
    name: catalog?.name ?? "",
    issuer_id: catalog?.issuer_id ?? null,
    issuer_name: "",
    network: catalog?.network ?? null,
    kind: catalog?.kind ?? "personal",
    program_id: catalog?.program_id ?? null,
    player_id: players[0]?.id ?? null,
    status,
    applied_date: null,
    approved_date: null,
    closed_date: null,
    planned_for: null,
    credit_limit: null,
    annual_fee: catalog?.annual_fee ?? 0,
    first_year_waived: catalog?.first_year_waived ?? false,
    statement_day: null,
    fx_fee: catalog?.fx_fee ?? 2.5,
    milestones: catalog
      ? milestonesFromCatalog(catalog, null)
      : [{ points: 0, spend: 0, deadline: null, note: null, status: "pending", days: 90 }],
    spend_progress: 0,
    bonus_received_date: null,
    bonus_value_override: null,
    referral_used: false,
    application_source: null,
    retention_offers: null,
    product_change: null,
    denial_reason: null,
    nexus_credit_used: null,
    last_used_date: null,
    notes: null,
  };

  return (
    <>
      <BackLink href="/cards/new" label="Choose a different card" />
      <PageHeader title={catalog ? catalog.name : "Add a custom card"} description={catalog ? catalog.bonus_summary : "Enter the card's details yourself."} />
      {catalog && (
        <Card className="mb-5 flex items-center gap-4 p-4">
          <CardArt from={catalog.art_from} to={catalog.art_to} network={catalog.network} size="sm" />
          <p className="text-sm text-stone-600">
            Offer details were last checked on {formatDate(catalog.verified_at)}. If your offer was different (for example, a targeted or
            referral offer), adjust the bonus tiers below.
          </p>
        </Card>
      )}
      <CardForm
        action={saveCard}
        values={values}
        mode="create"
        issuers={issuers.map((i) => ({ id: i.id, name: i.name }))}
        programs={programs.map((p) => ({ id: p.id, name: p.name, kind: p.kind }))}
        players={players.map((p) => ({ id: p.id, name: p.name }))}
      />
    </>
  );
}

function BackLink({ href = "/cards", label = "Back to my cards" }: { href?: string; label?: string }) {
  return (
    <Link href={href} className="mb-4 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900">
      <ArrowLeftIcon size={16} /> {label}
    </Link>
  );
}
