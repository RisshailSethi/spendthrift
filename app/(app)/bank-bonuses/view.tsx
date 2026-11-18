"use client";

import { useAppData } from "@/lib/use-app-data";
import { PageLoading } from "@/components/page-loading";
import { ConfirmSubmit, ModalForm } from "@/components/forms";
import { BankIcon, ExternalIcon, TrashIcon } from "@/components/icons";
import { Badge, Card, EmptyState, PageHeader, Stat, type Tone } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getBankBonuses, getPlayers } from "@/lib/data";
import { daysBetween, formatDate, relativeDays, todayISO } from "@/lib/dates";
import { money, number } from "@/lib/format";
import type { BankBonus, Player } from "@/lib/types";
import { deleteBankBonus, markBankBonus, saveBankBonus } from "./actions";

function statusOf(b: BankBonus, today: string): { label: string; tone: Tone } {
  if (b.closed_date) return { label: `Closed ${formatDate(b.closed_date)}`, tone: "gray" };
  if (b.bonus_received_date) {
    if (b.keep_open_until && b.keep_open_until > today) {
      return { label: `Keep open until ${formatDate(b.keep_open_until)}`, tone: "blue" };
    }
    return { label: "Bonus received · safe to close", tone: "green" };
  }
  if (b.requirement_deadline) {
    const days = daysBetween(today, b.requirement_deadline);
    if (days < 0) return { label: "Waiting for bonus", tone: "violet" };
    return { label: `Requirements due ${relativeDays(days)}`, tone: days <= 14 ? "amber" : "blue" };
  }
  return { label: "In progress", tone: "blue" };
}

function BonusFields({ b, players }: { b?: BankBonus; players: Player[] }) {
  return (
    <>
      {b && <input type="hidden" name="bonus_id" value={b.id} />}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Bank</label>
          <input name="bank" required defaultValue={b?.bank} placeholder="e.g. Tangerine" className="input" />
        </div>
        <div>
          <label className="label">Account</label>
          <input name="account_name" defaultValue={b?.account_name ?? ""} placeholder="e.g. Chequing" className="input" />
        </div>
        <div>
          <label className="label">Bonus ($)</label>
          <input name="bonus_amount" type="number" min={0} step="any" required defaultValue={b?.bonus_amount} className="input" />
        </div>
        <div>
          <label className="label">Opened on</label>
          <input name="opened_date" type="date" defaultValue={b?.opened_date ?? todayISO()} className="input" />
        </div>
        <div className="col-span-2">
          <label className="label">Requirements</label>
          <input name="requirements" defaultValue={b?.requirements ?? ""} placeholder="e.g. Set up payroll deposit and 2 bill payments" className="input" />
        </div>
        <div>
          <label className="label">Deposit needed ($)</label>
          <input name="deposit_required" type="number" min={0} step="any" defaultValue={b?.deposit_required ?? ""} className="input" />
        </div>
        <div>
          <label className="label">Requirements due</label>
          <input name="requirement_deadline" type="date" defaultValue={b?.requirement_deadline ?? ""} className="input" />
        </div>
        <div>
          <label className="label">Monthly fee ($)</label>
          <input name="monthly_fee" type="number" min={0} step="any" defaultValue={b?.monthly_fee ?? ""} className="input" />
        </div>
        <div>
          <label className="label">Keep open until</label>
          <input name="keep_open_until" type="date" defaultValue={b?.keep_open_until ?? ""} className="input" />
        </div>
        {b && (
          <>
            <div>
              <label className="label">Bonus received</label>
              <input name="bonus_received_date" type="date" defaultValue={b.bonus_received_date ?? ""} className="input" />
            </div>
            <div>
              <label className="label">Closed on</label>
              <input name="closed_date" type="date" defaultValue={b.closed_date ?? ""} className="input" />
            </div>
          </>
        )}
        <div className="col-span-2">
          <label className="label">Offer link</label>
          <input name="link" type="url" defaultValue={b?.link ?? ""} placeholder="https://" className="input" />
        </div>
        {players.length > 1 && (
          <div className="col-span-2">
            <label className="label">Account holder</label>
            <select name="player_id" defaultValue={b?.player_id ?? players[0].id} className="input">
              {players.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
        <div className="col-span-2">
          <label className="label">Notes</label>
          <input name="notes" defaultValue={b?.notes ?? ""} className="input" />
        </div>
      </div>
    </>
  );
}

export default function BankBonusesView() {
  const data = useAppData();
  if (!data) return <PageLoading />;
  const user = requireUser();
  const today = todayISO();
  const players = getPlayers(user.id);
  const bonuses = getBankBonuses(user.id);
  const year = today.slice(0, 4);
  const received = bonuses.filter((b) => b.bonus_received_date);
  const thisYear = received.filter((b) => b.bonus_received_date!.startsWith(year)).reduce((s, b) => s + b.bonus_amount, 0);
  const allTime = received.reduce((s, b) => s + b.bonus_amount, 0);
  const pending = bonuses.filter((b) => !b.bonus_received_date && !b.closed_date);
  const openAccounts = bonuses.filter((b) => !b.closed_date).length;

  return (
    <>
      <PageHeader
        title="Bank account bonuses"
        description="Chequing and savings sign-up bonuses: requirements, deadlines, and when it's safe to close the account."
        actions={
          <ModalForm label="Add a bonus" title="Add a bank account bonus" action={saveBankBonus} submitLabel="Save bonus" wide>
            <BonusFields players={players} />
          </ModalForm>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`Earned in ${year}`} value={money(thisYear)} />
        <Stat label="Earned all-time" value={money(allTime)} sub={`${number(received.length)} bonuses`} />
        <Stat label="Waiting on" value={money(pending.reduce((s, b) => s + b.bonus_amount, 0))} sub={`${number(pending.length)} in progress`} />
        <Stat label="Accounts open" value={number(openAccounts)} />
      </div>

      <div className="mt-6 space-y-3">
        {bonuses.length === 0 ? (
          <EmptyState
            icon={<BankIcon size={22} />}
            title="No bank bonuses yet"
            description="Canadian banks often pay $200–$500 for opening a chequing account and setting up direct deposits. Track each one here."
          />
        ) : (
          bonuses.map((b) => {
            const status = statusOf(b, today);
            return (
              <Card key={b.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900">
                      {b.bank}
                      {b.account_name ? ` · ${b.account_name}` : ""}
                    </p>
                    <p className="text-sm text-stone-500">
                      {money(b.bonus_amount)} bonus
                      {b.opened_date ? ` · opened ${formatDate(b.opened_date)}` : ""}
                      {players.length > 1 ? ` · ${players.find((p) => p.id === b.player_id)?.name ?? ""}` : ""}
                    </p>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>
                {b.requirements && <p className="mt-3 text-sm text-stone-700">{b.requirements}</p>}
                <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {[
                    ["Deposit", b.deposit_required ? money(b.deposit_required) : null],
                    ["Due", b.requirement_deadline ? formatDate(b.requirement_deadline) : null],
                    ["Monthly fee", b.monthly_fee ? money(b.monthly_fee) : null],
                    ["Received", b.bonus_received_date ? formatDate(b.bonus_received_date) : null],
                    ["Keep open until", b.keep_open_until ? formatDate(b.keep_open_until) : null],
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-xs text-stone-500">{k}</dt>
                        <dd className="font-medium text-stone-800">{v}</dd>
                      </div>
                    ))}
                </dl>
                {b.notes && <p className="mt-3 text-xs text-stone-500">{b.notes}</p>}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
                  {!b.bonus_received_date && !b.closed_date && (
                    <form action={markBankBonus}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="field" value="bonus_received_date" />
                      <button className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100">
                        Mark bonus received
                      </button>
                    </form>
                  )}
                  {!b.closed_date && (
                    <form action={markBankBonus}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="field" value="closed_date" />
                      <button className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50">
                        Mark closed today
                      </button>
                    </form>
                  )}
                  <ModalForm label="Edit" title={`Edit ${b.bank} bonus`} action={saveBankBonus} variant="ghost" size="sm" icon={false} submitLabel="Save changes" wide>
                    <BonusFields b={b} players={players} />
                  </ModalForm>
                  {b.link && (
                    <a href={b.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">
                      Offer <ExternalIcon size={12} />
                    </a>
                  )}
                  <form action={deleteBankBonus} className="ml-auto">
                    <input type="hidden" name="id" value={b.id} />
                    <ConfirmSubmit message={`Delete the ${b.bank} bonus?`} className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600">
                      <TrashIcon size={14} />
                    </ConfirmSubmit>
                  </form>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </>
  );
}
