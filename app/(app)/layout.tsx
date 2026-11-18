import { AppNav } from "@/components/app-nav";
import { requireUser } from "@/lib/auth";
import { logout } from "../(auth)/actions";

export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const user = requireUser();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      <AppNav name={user.name} email={user.email} logout={logout} />
      <main className="min-w-0 px-4 py-6 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
