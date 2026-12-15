"use client";

import { useRef, useState } from "react";
import { ActionForm, ConfirmSubmit, ModalForm, SubmitButton } from "@/components/forms";
import { ShieldIcon, TrashIcon } from "@/components/icons";
import { PageLoading } from "@/components/page-loading";
import { Card, CardHeader, PageHeader, buttonClass } from "@/components/ui";
import { householdIncome } from "@/lib/calc";
import { getPlayers } from "@/lib/data";
import { money } from "@/lib/format";
import { useAppData } from "@/lib/use-app-data";
import { exportData, exportReminders, importData, loadDemo, reminderEvents, removePlayer, resetAll, savePlayer, updateProfile } from "./actions";

export default function SettingsView() {
  const data = useAppData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  if (!data) return <PageLoading />;
  const players = getPlayers();
  const household = householdIncome(players);
  const reminders = reminderEvents();

  return (
    <>
      <PageHeader title="Settings" description="Your name, household members, and your saved data." />

      <div className="mb-5 flex items-start gap-3 rounded-2xl bg-brand-50 px-5 py-4 text-sm text-brand-900 ring-1 ring-brand-100">
        <ShieldIcon size={18} className="mt-0.5 shrink-0" />
        <p>
          Everything you enter is stored only in this browser on this device. Nothing is sent to a server. Download a backup to
          keep it safe or move it to another device.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Your name" />
          <ActionForm action={updateProfile} className="space-y-4 p-5">
            <div>
              <label className="label" htmlFor="st-name">Name</label>
              <input id="st-name" name="name" defaultValue={data.profile.name} required className="input" />
            </div>
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader title="Backup and restore" description="Your data as a JSON file." />
          <div className="space-y-4 p-5">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={exportData} className={buttonClass("secondary")}>
                Download backup
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} className={buttonClass("secondary")}>
                Restore from backup
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (!window.confirm("Replace everything in this browser with the backup?")) return;
                  const res = await importData(file);
                  setImportMsg(res.ok ? { ok: true, text: res.message ?? "Restored." } : { text: res.error ?? "Couldn't restore." });
                }}
              />
            </div>
            {importMsg && <p className={importMsg.ok ? "text-sm text-emerald-700" : "text-sm text-red-700"}>{importMsg.text}</p>}
            <p className="text-xs text-stone-500">Restoring replaces what&apos;s currently saved in this browser.</p>
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Household"
          description="Track a partner's cards as a second player. Incomes are used to check Visa Infinite and World Elite requirements; monthly spend powers the next-card planner."
          action={
            <ModalForm label="Add person" title="Add a household member" action={savePlayer} size="sm" submitLabel="Add">
              <div>
                <label className="label" htmlFor="pl-new-name">Name</label>
                <input id="pl-new-name" name="name" required placeholder="e.g. Jordan" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="pl-new-income">Annual personal income ($)</label>
                <input id="pl-new-income" name="income" type="number" min={0} step={1000} className="input" />
                <p className="hint">Optional. Only used for income-requirement checks.</p>
              </div>
              <div>
                <label className="label" htmlFor="pl-new-spend">Typical monthly card spend ($)</label>
                <input id="pl-new-spend" name="monthly_spend" type="number" min={0} step={100} className="input" />
                <p className="hint">Optional. The next-card planner uses it to fit minimum spends.</p>
              </div>
            </ModalForm>
          }
        />
        <div className="space-y-3 p-5">
          {players.map((p, i) => (
            <div key={p.id} className="flex flex-col gap-3 rounded-xl border border-stone-200 p-4 sm:flex-row sm:items-end">
              <ActionForm action={savePlayer} className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
                <input type="hidden" name="player_id" value={p.id} />
                <div className="flex-1">
                  <label className="label" htmlFor={`pl-${p.id}-name`}>{i === 0 ? "Player 1 (you)" : `Player ${i + 1}`}</label>
                  <input id={`pl-${p.id}-name`} name="name" defaultValue={p.name} required className="input" />
                </div>
                <div className="sm:w-56">
                  <label className="label" htmlFor={`pl-${p.id}-income`}>Personal income ($/yr)</label>
                  <input id={`pl-${p.id}-income`} name="income" type="number" min={0} step={1000} defaultValue={p.income ?? ""} placeholder="Optional" className="input" />
                </div>
                <div className="sm:w-48">
                  <label className="label" htmlFor={`pl-${p.id}-spend`}>Monthly card spend ($)</label>
                  <input id={`pl-${p.id}-spend`} name="monthly_spend" type="number" min={0} step={100} defaultValue={p.monthly_spend ?? ""} placeholder="Optional" className="input" />
                </div>
                <SubmitButton variant="secondary">Save</SubmitButton>
              </ActionForm>
              {players.length > 1 && i > 0 && (
                <form action={removePlayer}>
                  <input type="hidden" name="player_id" value={p.id} />
                  <ConfirmSubmit
                    message={`Remove ${p.name}? Their cards and records move to ${players[0].name}.`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 px-3 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    <TrashIcon size={14} /> Remove
                  </ConfirmSubmit>
                </form>
              )}
            </div>
          ))}
          <p className="text-sm text-stone-500">
            Household income: <span className="font-medium text-stone-800">{household !== null ? money(household) : "not set"}</span>
          </p>
        </div>
      </Card>

      <Card className="mt-5">
        <CardHeader
          title="Calendar reminders"
          description="Minimum-spend deadlines, bonus windows opening, expected annual fees, and a retention-call reminder 30 days before each fee."
        />
        <div className="flex flex-wrap items-center gap-3 p-5">
          <button type="button" onClick={exportReminders} disabled={!reminders.length} className={buttonClass("secondary")}>
            Export reminders (.ics)
          </button>
          <p className="text-sm text-stone-500">
            {reminders.length
              ? `${reminders.length} upcoming ${reminders.length === 1 ? "reminder" : "reminders"}. Import the file into Google Calendar, Apple Calendar or Outlook. Export again after changes.`
              : "No upcoming dates yet. Add an open card to get reminders."}
          </p>
        </div>
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Demo data" description="Replace your data with a sample household to see every feature." />
          <div className="p-5">
            <button
              type="button"
              onClick={() => window.confirm("Replace everything in this browser with demo data?") && loadDemo()}
              className={buttonClass("secondary")}
            >
              Load demo data
            </button>
          </div>
        </Card>

        <Card className="border-red-100">
          <CardHeader title="Erase everything" description="Deletes all cards, points and history saved in this browser." />
          <form action={resetAll} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="label" htmlFor="st-del">Type DELETE to confirm</label>
              <input id="st-del" name="confirm" required pattern="DELETE" className="input" autoComplete="off" />
            </div>
            <ConfirmSubmit
              message="Erase all SpendThrift data in this browser? This can't be undone unless you have a backup."
              className="inline-flex h-10 items-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700"
            >
              Erase data
            </ConfirmSubmit>
          </form>
        </Card>
      </div>
    </>
  );
}
