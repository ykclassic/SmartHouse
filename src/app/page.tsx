import Link from "next/link";

const destinations = [
  {
    href: "/auth/sign-up",
    eyebrow: "FIRST TIME HERE",
    title: "Create your house",
    description: "Set up your own little smart home and become its owner.",
    icon: "🏡",
    primary: true,
  },
  {
    href: "/owner",
    eyebrow: "HOUSE OWNER",
    title: "Open the control room",
    description: "Launch the remote or put the 3D house on a bigger screen.",
    icon: "✨",
    primary: false,
  },
  {
    href: "/display",
    eyebrow: "BIG SCREEN",
    title: "Explore the 3D house",
    description: "Watch the lights, doors, curtains and fan respond live.",
    icon: "🖥️",
    primary: false,
  },
  {
    href: "/remote",
    eyebrow: "IN YOUR HANDS",
    title: "Open the remote",
    description: "Control every room with simple taps and fun scene presets.",
    icon: "🎮",
    primary: false,
  },
];

export default function HomePage() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#07111f] px-5 py-8 text-white sm:px-8">
      <div className="pointer-events-none absolute -left-24 top-12 -z-10 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 -z-10 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl" />
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-2xl">⌂</span>
            <span>
              <span className="block text-sm font-bold tracking-[.18em] text-cyan-200">SMART</span>
              <span className="block text-xs font-semibold tracking-[.32em] text-white/65">HOUSE</span>
            </span>
          </Link>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[10px] font-semibold uppercase tracking-[.18em] text-cyan-100/75">
            Your little world
          </span>
        </header>

        <section className="grid items-center gap-8 py-14 sm:py-20 md:grid-cols-[1.05fr_.95fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.28em] text-cyan-300">A home full of magic</p>
            <h1 className="mt-5 max-w-xl text-4xl font-black leading-[1.08] tracking-tight sm:text-6xl">
              Welcome to your <span className="text-cyan-300">SmartHouse.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-300">
              Switch on the lights, open the doors, ring the doorbell and watch your very own 3D house come alive.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/auth/sign-up" className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-950/40 transition hover:bg-cyan-200">
                Build my house <span aria-hidden="true">→</span>
              </Link>
              <Link href="/owner" className="rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                Owner sign in
              </Link>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="absolute inset-8 rounded-full bg-cyan-400/15 blur-3xl" />
            <div className="relative rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-800/90 to-slate-950/90 p-5 shadow-2xl shadow-black/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">House overview</span>
                <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold text-emerald-300">READY TO PLAY</span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
                  <span className="text-3xl">💡</span>
                  <p className="mt-3 text-sm font-semibold">Smart lights</p>
                  <p className="mt-1 text-xs text-slate-500">Every room</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
                  <span className="text-3xl">🚪</span>
                  <p className="mt-3 text-sm font-semibold">Doors & garage</p>
                  <p className="mt-1 text-xs text-slate-500">Open and close</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
                  <span className="text-3xl">🌙</span>
                  <p className="mt-3 text-sm font-semibold">Day & night</p>
                  <p className="mt-1 text-xs text-slate-500">Change the mood</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4">
                  <span className="text-3xl">🎬</span>
                  <p className="mt-3 text-sm font-semibold">Magic scenes</p>
                  <p className="mt-1 text-xs text-slate-500">One-tap presets</p>
                </div>
              </div>
              <p className="mt-4 text-center text-xs text-slate-500">A playful smart-home simulation built just for exploring.</p>
            </div>
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          {destinations.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={
                "group rounded-2xl border p-5 transition hover:-translate-y-0.5 hover:border-cyan-300/40 " +
                (item.primary
                  ? "border-cyan-300/30 bg-cyan-300/10"
                  : "border-white/10 bg-white/[.035]")
              }
            >
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-2xl">{item.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-bold tracking-[.2em] text-cyan-300">{item.eyebrow}</span>
                  <span className="mt-1 block text-lg font-bold">{item.title}</span>
                  <span className="mt-1 block text-sm leading-6 text-slate-400">{item.description}</span>
                </span>
                <span className="ml-auto text-slate-500 transition group-hover:translate-x-1 group-hover:text-cyan-300">→</span>
              </div>
            </Link>
          ))}
        </section>

        <footer className="mt-10 border-t border-white/10 py-5 text-center text-xs text-slate-500">
          SmartHouse is a simulated home experience. It does not control physical devices.
        </footer>
      </div>
    </main>
  );
}
