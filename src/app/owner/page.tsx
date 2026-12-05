import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { auth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  const { data, error } = await auth.getSession();
  if (error || !data?.session || !data.user) redirect("/auth/sign-in");

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-8 px-6 py-12 text-slate-100">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-cyan-400">SmartHouse</p>
          <h1 className="mt-2 text-3xl font-semibold">Owner access</h1>
        </div>
        <SignOutButton />
      </header>
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
        <h2 className="font-semibold">Authenticated identity</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-[9rem_1fr]">
          <dt className="text-slate-400">Email</dt>
          <dd className="break-all">{data.user.email}</dd>
          <dt className="text-slate-400">Neon Auth user ID</dt>
          <dd className="break-all font-mono text-xs">{data.user.id}</dd>
          <dt className="text-slate-400">Session created</dt>
          <dd>{data.session.createdAt.toISOString()}</dd>
        </dl>
      </section>
      <section className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-6">
        <h2 className="font-semibold text-amber-200">House session not connected</h2>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Neon Auth sign-in is active. House-session selection and management remain disabled until a database environment is configured and the owner-to-session workflow is enabled.
        </p>
      </section>
      <Link href="/" className="inline-block text-sm text-cyan-400">Return to SmartHouse</Link>
    </main>
  );
}
