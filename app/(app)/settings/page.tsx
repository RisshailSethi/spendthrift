import type { Metadata } from "next";
import { ActionForm, ConfirmSubmit, ModalForm, SubmitButton } from "@/components/forms";
import { TrashIcon } from "@/components/icons";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { householdIncome } from "@/lib/calc";
import { getPlayers } from "@/lib/data";
import { money } from "@/lib/format";
import { changePassword, deleteAccount, removePlayer, savePlayer, updateProfile } from "./actions";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  const user = requireUser();
  const players = getPlayers(user.id);
  const household = householdIncome(players);

  return (
    <>
      <PageHeader title="Settings" description="Your account, household members and data." />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" />
          <ActionForm action={updateProfile} className="space-y-4 p-5">
            <div>
              <label className="label" htmlFor="st-name">Name</label>
              <input id="st-name" name="name" defaultValue={user.name} required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="st-email">Email</label>
              <input id="st-email" name="email" type="email" defaultValue={user.email} required className="input" />
            </div>
            <SubmitButton>Save profile</SubmitButton>
          </ActionForm>
        </Card>

        <Card>
          <CardHeader title="Password" />
          <ActionForm action={changePassword} resetOnSuccess className="space-y-4 p-5">
            <div>
              <label className="label" htmlFor="st-cur">Current password</label>
              <input id="st-cur" name="current_password" type="password" autoComplete="current-password" required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="st-new">New password</label>
              <input id="st-new" name="new_password" type="password" autoComplete="new-password" minLength={8} required className="input" />
            </div>
            <SubmitButton>Change password</SubmitButton>
          </ActionForm>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Household"
          description="Track a partner's cards as a second player. Incomes are used to check Visa Infinite and World Elite requirements."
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

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Your data" description="Download everything you've entered as a JSON file." />
          <div className="p-5">
            <a href="/api/export" className="inline-flex h-10 items-center rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-800 shadow-sm hover:bg-stone-50">
              Export my data
            </a>
          </div>
        </Card>

        <Card className="border-red-100">
          <CardHeader title="Delete account" description="Permanently removes your account and everything in it." />
          <form action={deleteAccount} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="label" htmlFor="st-del">Type DELETE to confirm</label>
              <input id="st-del" name="confirm" required pattern="DELETE" className="input" autoComplete="off" />
            </div>
            <ConfirmSubmit
              message="Delete your SpendThrift account and all of its data? This can't be undone."
              className="inline-flex h-10 items-center rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700"
            >
              Delete account
            </ConfirmSubmit>
          </form>
        </Card>
      </div>
    </>
  );
}
