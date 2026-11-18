"use client";

import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "./forms";
import { PlusIcon, TrashIcon } from "./icons";
import { cx } from "./ui";
import type { ActionState, CardStatus, Milestone } from "@/lib/types";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

export interface CardFormValues {
  id?: number;
  catalog_slug: string | null;
  name: string;
  issuer_id: string | null;
  issuer_name: string;
  network: string | null;
  kind: string;
  program_id: string | null;
  player_id: number | null;
  status: CardStatus;
  applied_date: string | null;
  approved_date: string | null;
  closed_date: string | null;
  planned_for: string | null;
  credit_limit: number | null;
  annual_fee: number;
  first_year_waived: boolean;
  statement_day: number | null;
  fx_fee: number | null;
  milestones: Milestone[];
  spend_progress: number;
  bonus_received_date: string | null;
  bonus_value_override: number | null;
  referral_used: boolean;
  application_source: string | null;
  retention_offers: string | null;
  product_change: string | null;
  denial_reason: string | null;
  nexus_credit_used: string | null;
  last_used_date: string | null;
  notes: string | null;
}

const STATUS_OPTIONS: { value: CardStatus; label: string; hint: string }[] = [
  { value: "planned", label: "Planned", hint: "On your wishlist" },
  { value: "pending", label: "Applied", hint: "Waiting for a decision" },
  { value: "active", label: "Open", hint: "Approved and active" },
  { value: "closed", label: "Closed", hint: "Cancelled or switched" },
  { value: "denied", label: "Denied", hint: "Application declined" },
];

function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + days * 86_400_000).toISOString().slice(0, 10);
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-card sm:p-6">
      <h2 className="text-base font-semibold text-stone-900">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-stone-500">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function CardForm({
  action,
  values,
  issuers,
  programs,
  players,
  mode,
}: {
  action: Action;
  values: CardFormValues;
  issuers: { id: string; name: string }[];
  programs: { id: string; name: string; kind: string }[];
  players: { id: number; name: string }[];
  mode: "create" | "edit";
}) {
  const [status, setStatus] = useState<CardStatus>(values.status);
  const [applied, setApplied] = useState(values.applied_date ?? "");
  const [approved, setApproved] = useState(values.approved_date ?? "");
  const [issuerId, setIssuerId] = useState(values.issuer_id ?? "");
  const [programId, setProgramId] = useState(values.program_id ?? "");
  const [milestones, setMilestones] = useState<Milestone[]>(values.milestones);
  const fromCatalog = !!values.catalog_slug;

  const program = programs.find((p) => p.id === programId);
  const isCash = program?.kind === "cashback";
  const baseDate = approved || applied || "";

  function changeBase(nextBase: string, prevBase: string) {
    setMilestones((ms) =>
      ms.map((m) => {
        if (!nextBase) return m;
        let next = m;
        if (m.days != null && (!m.deadline || (prevBase && m.deadline === addDays(prevBase, m.days)))) {
          next = { ...next, deadline: addDays(nextBase, m.days) };
        }
        if (m.from != null && (!m.opens || (prevBase && m.opens === addDays(prevBase, m.from)))) {
          next = { ...next, opens: addDays(nextBase, m.from) };
        }
        return next;
      })
    );
  }

  function updateMilestone(i: number, patch: Partial<Milestone>) {
    setMilestones((ms) => ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  }

  const milestoneJson = useMemo(() => JSON.stringify(milestones), [milestones]);
  const showDates = status !== "planned";

  return (
    <ActionForm action={action} className="space-y-5">
      {values.id && <input type="hidden" name="card_id" value={values.id} />}
      <input type="hidden" name="catalog_slug" value={values.catalog_slug ?? ""} />
      <input type="hidden" name="milestones" value={milestoneJson} />

      <Section title="Status" description="Where this card is in your churning cycle.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STATUS_OPTIONS.map((o) => (
            <label
              key={o.value}
              className={cx(
                "cursor-pointer rounded-xl border px-3 py-2.5 text-sm transition",
                status === o.value ? "border-brand-500 bg-brand-50 ring-1 ring-brand-500" : "border-stone-200 hover:border-stone-300"
              )}
            >
              <input
                type="radio"
                name="status"
                value={o.value}
                checked={status === o.value}
                onChange={() => setStatus(o.value)}
                className="sr-only"
              />
              <span className="block font-medium text-stone-900">{o.label}</span>
              <span className="block text-xs text-stone-500">{o.hint}</span>
            </label>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {status === "planned" && (
            <div>
              <label className="label" htmlFor="planned_for">Planned month</label>
              <input id="planned_for" name="planned_for" type="month" defaultValue={values.planned_for ?? ""} className="input" />
            </div>
          )}
          {showDates && (
            <div>
              <label className="label" htmlFor="applied_date">Applied on</label>
              <input
                id="applied_date"
                name="applied_date"
                type="date"
                value={applied}
                onChange={(e) => {
                  const prev = approved || applied;
                  setApplied(e.target.value);
                  if (!approved) changeBase(e.target.value, prev);
                }}
                className="input"
              />
            </div>
          )}
          {(status === "active" || status === "closed") && (
            <div>
              <label className="label" htmlFor="approved_date">Approved on</label>
              <input
                id="approved_date"
                name="approved_date"
                type="date"
                value={approved}
                required={status === "active" || status === "closed"}
                onChange={(e) => {
                  const prev = approved || applied;
                  setApproved(e.target.value);
                  changeBase(e.target.value || applied, prev);
                }}
                className="input"
              />
            </div>
          )}
          {status === "closed" && (
            <div>
              <label className="label" htmlFor="closed_date">Closed on</label>
              <input id="closed_date" name="closed_date" type="date" defaultValue={values.closed_date ?? ""} required className="input" />
            </div>
          )}
          {status === "denied" && (
            <div className="sm:col-span-2">
              <label className="label" htmlFor="denial_reason">Reason given</label>
              <input id="denial_reason" name="denial_reason" defaultValue={values.denial_reason ?? ""} placeholder="e.g. Too many recent inquiries" className="input" />
            </div>
          )}
        </div>

        {mode === "create" && status !== "planned" && (
          <div className="mt-5 rounded-xl bg-stone-50 p-4">
            <p className="text-sm font-medium text-stone-800">Log the hard inquiry for this application?</p>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {[
                ["both", "Both bureaus"],
                ["equifax", "Equifax"],
                ["transunion", "TransUnion"],
                ["none", "Don't log"],
              ].map(([value, label]) => (
                <label key={value} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-1.5">
                  <input type="radio" name="log_inquiry" value={value} defaultChecked={value === "equifax"} className="accent-brand-600" />
                  {label}
                </label>
              ))}
            </div>
            <p className="hint">Not sure which bureau? Equifax is a safe default — you can edit it on the Credit page.</p>
          </div>
        )}
      </Section>

      <Section title="Card details">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Card name</label>
            <input id="name" name="name" defaultValue={values.name} required readOnly={fromCatalog && mode === "create"} className="input read-only:bg-stone-50" />
          </div>
          <div>
            <label className="label" htmlFor="issuer_id">Issuer</label>
            <select id="issuer_id" name="issuer_id" value={issuerId} onChange={(e) => setIssuerId(e.target.value)} className="input">
              <option value="">Other</option>
              {issuers.map((i) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
          </div>
          {!issuerId && (
            <div>
              <label className="label" htmlFor="issuer_name">Issuer name</label>
              <input id="issuer_name" name="issuer_name" defaultValue={values.issuer_name} placeholder="e.g. Desjardins" className="input" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="network">Network</label>
            <select id="network" name="network" defaultValue={values.network ?? ""} className="input">
              <option value="">—</option>
              <option value="visa">Visa</option>
              <option value="mastercard">Mastercard</option>
              <option value="amex">American Express</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="kind">Type</label>
            <select id="kind" name="kind" defaultValue={values.kind} className="input">
              <option value="personal">Personal</option>
              <option value="business">Business</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="program_id">Rewards program</label>
            <select id="program_id" name="program_id" value={programId} onChange={(e) => setProgramId(e.target.value)} className="input">
              <option value="">—</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          {players.length > 1 && (
            <div>
              <label className="label" htmlFor="player_id">Cardholder</label>
              <select id="player_id" name="player_id" defaultValue={values.player_id ?? players[0]?.id} className="input">
                {players.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          )}
          {players.length === 1 && <input type="hidden" name="player_id" value={players[0].id} />}
          <div>
            <label className="label" htmlFor="credit_limit">Credit limit</label>
            <input id="credit_limit" name="credit_limit" type="number" min={0} step="any" defaultValue={values.credit_limit ?? ""} placeholder="$" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="annual_fee">Annual fee</label>
            <input id="annual_fee" name="annual_fee" type="number" min={0} step="any" defaultValue={values.annual_fee} className="input" />
            <label className="mt-2 inline-flex items-center gap-2 text-sm text-stone-600">
              <input type="checkbox" name="first_year_waived" defaultChecked={values.first_year_waived} className="h-4 w-4 accent-brand-600" />
              First-year fee waived or rebated
            </label>
          </div>
          <div>
            <label className="label" htmlFor="statement_day">Statement closes on day</label>
            <input id="statement_day" name="statement_day" type="number" min={1} max={31} defaultValue={values.statement_day ?? ""} placeholder="1–31" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="fx_fee">Foreign transaction fee (%)</label>
            <input id="fx_fee" name="fx_fee" type="number" min={0} step="0.1" defaultValue={values.fx_fee ?? ""} placeholder="2.5" className="input" />
          </div>
        </div>
      </Section>

      <Section
        title="Welcome bonus"
        description={
          fromCatalog
            ? "Pre-filled from the current offer. Deadlines follow your approval date — edit anything that's different for you."
            : "Add each part of the bonus. Spend amounts are cumulative from the day you're approved."
        }
      >
        <div className="space-y-3">
          {milestones.length === 0 && <p className="text-sm text-stone-500">No welcome bonus on this card.</p>}
          {milestones.map((m, i) => (
            <div key={i} className="grid grid-cols-2 gap-3 rounded-xl border border-stone-200 p-3 md:grid-cols-[1fr_1fr_1.2fr_1.4fr_1fr_auto] md:items-end">
              <div>
                <label className="label text-xs">{isCash ? "Cash ($)" : "Points"}</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={isCash ? m.points / 100 : m.points}
                  onChange={(e) => updateMilestone(i, { points: Math.round(Number(e.target.value || 0) * (isCash ? 100 : 1)) })}
                  className="input"
                />
              </div>
              <div>
                <label className="label text-xs">{m.from != null || m.opens ? "Spend in window ($)" : "Total spend ($)"}</label>
                <input type="number" min={0} step="any" value={m.spend} onChange={(e) => updateMilestone(i, { spend: Number(e.target.value || 0) })} className="input" />
              </div>
              <div>
                <label className="label text-xs">Deadline</label>
                <input type="date" value={m.deadline ?? ""} onChange={(e) => updateMilestone(i, { deadline: e.target.value || null, days: null })} className="input" />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="label text-xs">Note</label>
                <input value={m.note ?? ""} onChange={(e) => updateMilestone(i, { note: e.target.value })} placeholder="e.g. First purchase" className="input" />
              </div>
              <div>
                <label className="label text-xs">Status</label>
                <select
                  value={m.status}
                  onChange={(e) => updateMilestone(i, { status: e.target.value as Milestone["status"], posted_date: e.target.value === "posted" ? m.posted_date ?? new Date().toISOString().slice(0, 10) : null })}
                  className="input"
                >
                  <option value="pending">Pending</option>
                  <option value="posted">Posted</option>
                  <option value="missed">Missed</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => setMilestones((ms) => ms.filter((_, j) => j !== i))}
                className="flex h-10 items-center justify-center rounded-lg px-2 text-stone-400 hover:bg-red-50 hover:text-red-600"
                aria-label="Remove milestone"
              >
                <TrashIcon size={16} />
              </button>
              {(m.from != null || m.opens) && (
                <div className="col-span-2 flex flex-wrap items-center gap-2 text-xs text-stone-500 md:col-span-6">
                  <span>Timed window opens</span>
                  <input
                    type="date"
                    value={m.opens ?? ""}
                    onChange={(e) => updateMilestone(i, { opens: e.target.value || null, from: null })}
                    className="input h-8 w-40 py-1"
                    aria-label="Window opens"
                  />
                  <span>Only spend inside the window counts (1 = any purchase, 0 = posts automatically).</span>
                </div>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setMilestones((ms) => [
                ...ms,
                {
                  points: 0,
                  spend: ms.at(-1)?.spend ?? 0,
                  deadline: baseDate ? addDays(baseDate, 90) : null,
                  note: null,
                  status: "pending",
                  days: null,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800"
          >
            <PlusIcon size={16} /> Add a bonus tier
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-stone-100 pt-5 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="spend_progress">Spent so far ($)</label>
            <input id="spend_progress" name="spend_progress" type="number" min={0} step="any" defaultValue={values.spend_progress} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="bonus_received_date">Bonus fully posted on</label>
            <input id="bonus_received_date" name="bonus_received_date" type="date" defaultValue={values.bonus_received_date ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="bonus_value_override">Your value for the bonus ($)</label>
            <input id="bonus_value_override" name="bonus_value_override" type="number" min={0} step="any" defaultValue={values.bonus_value_override ?? ""} placeholder="Auto" className="input" />
            <p className="hint">Leave blank to use your point valuations.</p>
          </div>
        </div>
      </Section>

      <Section title="Extras" description="Optional details your churning spreadsheet used to hold.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="application_source">Where you applied</label>
            <input id="application_source" name="application_source" defaultValue={values.application_source ?? ""} placeholder="e.g. Partner's referral link" className="input" />
            <label className="mt-2 inline-flex items-center gap-2 text-sm text-stone-600">
              <input type="checkbox" name="referral_used" defaultChecked={values.referral_used} className="h-4 w-4 accent-brand-600" />
              I used a referral link
            </label>
          </div>
          <div>
            <label className="label" htmlFor="product_change">Product switched to</label>
            <input id="product_change" name="product_change" defaultValue={values.product_change ?? ""} placeholder="e.g. TD Rewards Visa" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="last_used_date">Last used</label>
            <input id="last_used_date" name="last_used_date" type="date" defaultValue={values.last_used_date ?? ""} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="nexus_credit_used">NEXUS credit last used</label>
            <input id="nexus_credit_used" name="nexus_credit_used" type="date" defaultValue={values.nexus_credit_used ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="retention_offers">Retention offers</label>
            <textarea id="retention_offers" name="retention_offers" rows={2} defaultValue={values.retention_offers ?? ""} placeholder="e.g. Nov 2026: offered 10,000 points to keep the card" className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">Notes</label>
            <textarea id="notes" name="notes" rows={3} defaultValue={values.notes ?? ""} className="input" />
          </div>
        </div>
      </Section>

      <div className="sticky bottom-4 z-10 flex justify-end">
        <div className="rounded-xl border border-stone-200 bg-white/95 p-2 shadow-lift backdrop-blur">
          <SubmitButton pendingText={mode === "create" ? "Adding…" : "Saving…"}>{mode === "create" ? "Add card" : "Save changes"}</SubmitButton>
        </div>
      </div>
    </ActionForm>
  );
}
