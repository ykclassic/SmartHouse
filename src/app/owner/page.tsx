import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { SessionAccessManager } from "@/components/owner/session-access-manager";
import { auth } from "@/lib/auth/server";
import { readNeonAuthConfig } from "@/lib/auth/config";
import { principalFromVerifiedNeonAuthUser } from "@/lib/auth/principal";
import { getOrCreateOwnerHouseSession } from "@/services/session.service";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  const { data, error } = await auth.getSession();
  if (error || !data?.session || !data.user) redirect("/auth/sign-in");

  const principal = principalFromVerifiedNeonAuthUser(
    data.user.id,
    data.user.emailVerified,
    readNeonAuthConfig().issuer,
  );

  if (!principal) {
    redirect(`/auth/verify-email?email=${encodeURIComponent(data.user.email)}`);
  }

  const { session: house, created } = await getOrCreateOwnerHouseSession(principal);

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-8 px-6 py-12 text-slate-100">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-cyan-400">SmartHouse</p>
          <h1 className="mt-2 text-3xl font-semibold">Your house</h1>
        </div>
        <SignOutButton />
      </header>
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="font-semibold">Verified owner account</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-[9rem_1fr]">
          <dt className="text-slate-400">Email</dt>
          <dd className="break-all">{data.user.email}</dd>
          <dt className="text-slate-400">House session</dt>
          <dd className="break-all font-mono text-xs">{house.sessionId}</dd>
          <dt className="text-slate-400">Onboarding</dt>
          <dd>{created ? "First house created" : "Existing house restored"}</dd>
          <dt className="text-slate-400">State version</dt>
          <dd>{house.stateVersion}</dd>
        </dl>
      </section>
      <SessionAccessManager sessionId={house.sessionId} />
      <p className="text-sm leading-6 text-slate-400">
        Your house and owner membership are stored together. Repeated sign-ins reuse this house; they do not create additional houses.
      </p>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link href="/display" className="text-cyan-400">Open 3D display</Link>
        <Link href="/remote" className="text-cyan-400">Open remote controller</Link>
        <Link href="/" className="text-cyan-400">Return to SmartHouse</Link>
      </div>
    </main>
  );
}
