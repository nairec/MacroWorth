import Link from "next/link";

const features = [
  {
    title: "AI Analysis",
    desc: "Deep-dive institutional-quality reports powered by LLMs.",
  },
  {
    title: "Compare Assets",
    desc: "Side-by-side fund and stock comparison with key metrics.",
  },
  {
    title: "Open Source",
    desc: "Self-host or use our cloud. Full transparency, no lock-in.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full bg-cyan-500/20 blur-[150px]" />
        <div className="absolute -bottom-40 -right-40 h-[600px] w-[600px] rounded-full bg-purple-500/20 blur-[150px]" />
        <div className="absolute top-1/3 right-1/4 h-[300px] w-[300px] rounded-full bg-pink-500/10 blur-[100px]" />
      </div>

      <div className="relative z-10">
        <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <span className="text-lg font-semibold text-white/90">MacroWorth</span>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm text-white/60 hover:text-white/90 transition"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur-lg transition hover:bg-white/20"
            >
              Get Started
            </Link>
          </div>
        </header>

        <main className="flex flex-col items-center px-4 pb-32 pt-24">
          <section className="max-w-3xl space-y-8 text-center">
            <h1 className="text-6xl font-bold tracking-tight text-white">
              <span className="bg-gradient-to-r from-cyan-300 via-white to-purple-300 bg-clip-text text-transparent">
                MacroWorth
              </span>
            </h1>
            <p className="mx-auto max-w-2xl text-lg leading-relaxed text-white/50">
              Open-source AI-powered analysis for investment funds.
              Research, compare, and understand any fund with institutional-quality reports.
            </p>
            <div className="flex items-center justify-center gap-4 pt-2">
              <Link
                href="/register"
                className="rounded-xl border border-white/10 bg-white/10 px-7 py-3 text-sm font-semibold text-white backdrop-blur-lg transition hover:bg-white/20"
              >
                Get Started
              </Link>
              <Link
                href="/login"
                className="rounded-xl border border-white/10 bg-white/[0.03] px-7 py-3 text-sm font-semibold text-white/70 backdrop-blur-lg transition hover:bg-white/10"
              >
                Sign In
              </Link>
            </div>
          </section>

          <section className="mt-32 grid max-w-4xl gap-6 sm:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 text-left backdrop-blur-xl transition hover:bg-white/[0.06]"
              >
                <h3 className="text-sm font-semibold text-white/80">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/40">{f.desc}</p>
              </div>
            ))}
          </section>

          <footer className="mt-24">
            <a
              href="https://github.com/anomalyco/MacroWorth"
              className="text-xs text-white/30 transition hover:text-white/60"
            >
              GitHub
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}
