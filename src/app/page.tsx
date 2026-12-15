import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center gap-8 px-6 py-16">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[.25em] text-cyan-400">SmartHouse</p>
        <h1 className="mt-3 text-4xl font-semibold">A connected home, in three dimensions.</h1>
        <p className="mt-3 text-slate-400">A simulated smart-house controller with Neon Auth owner sign-in.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link className="rounded-2xl border border-slate-700 bg-slate-900 p-6" href="/owner">
          <h2 className="text-xl font-semibold">Owner access</h2>
          <p className="text-sm text-slate-400">Sign in to the owner surface.</p>
        </Link>
        <Link className="rounded-2xl border border-cyan-700 bg-cyan-950/30 p-6" href="/auth/sign-up">
          <h2 className="text-xl font-semibold">Create your account</h2>
          <p className="text-sm text-slate-400">Register, verify your email, and create your private house.</p>
        </Link>
        <Link className="rounded-2xl border border-slate-700 bg-slate-900 p-6" href="/display">
          <h2 className="text-xl font-semibold">3D Display</h2>
          <p className="text-sm text-slate-400">Read-only visualization.</p>
        </Link>
        <Link className="rounded-2xl border border-slate-700 bg-slate-900 p-6" href="/remote">
          <h2 className="text-xl font-semibold">Remote Controller</h2>
          <p className="text-sm text-slate-400">Controller interface.</p>
        </Link>
      </div>
      <p className="text-xs text-slate-500">No physical IoT devices. No fabricated persisted state.</p>
    </main>
  );
}
