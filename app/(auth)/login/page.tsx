import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/forms";
import { getCurrentUser } from "@/lib/auth";
import { login } from "../actions";
import { AuthShell } from "../auth-shell";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  if (getCurrentUser()) redirect("/dashboard");
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see your bonuses, deadlines and points."
      footer={
        <>
          New to SpendThrift?{" "}
          <Link href="/signup" className="font-medium text-brand-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <ActionForm action={login} className="space-y-4">
        <input type="hidden" name="next" value={searchParams.next ?? ""} />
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
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input" />
        </div>
        <SubmitButton className="w-full" pendingText="Logging in…">
          Log in
        </SubmitButton>
      </ActionForm>
    </AuthShell>
  );
}
