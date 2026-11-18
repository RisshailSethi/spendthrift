import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/forms";
import { getCurrentUser } from "@/lib/auth";
import { signup } from "../actions";
import { AuthShell } from "../auth-shell";

export const metadata: Metadata = { title: "Create your account" };

export default function SignupPage() {
  if (getCurrentUser()) redirect("/dashboard");
  return (
    <AuthShell
      title="Create your account"
      subtitle="Start tracking your cards in a couple of minutes."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <ActionForm action={signup} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">
            Your name
          </label>
          <input id="name" name="name" autoComplete="given-name" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className="input" />
          <p className="hint">At least 8 characters.</p>
        </div>
        <SubmitButton className="w-full" pendingText="Creating account…">
          Create account
        </SubmitButton>
        <p className="text-xs leading-5 text-stone-500">
          SpendThrift never asks for bank logins. Card offers are for information only — confirm terms with the issuer.
        </p>
      </ActionForm>
    </AuthShell>
  );
}
