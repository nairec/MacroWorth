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
    <div className="flex flex-col items-center pb-24 pt-12 sm:pb-32 sm:pt-20">
      <section className="max-w-3xl space-y-6 text-center sm:space-y-8">
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
          <span className="bg-gradient-to-r from-cyan-300 via-white to-purple-300 bg-clip-text text-transparent">
            MacroWorth
          </span>
        </h1>
        <p className="mx-auto max-w-2xl text-base leading-relaxed text-white/50 sm:text-lg">
          Open-source AI-powered analysis for investment funds.
          Research, compare, and understand any fund with institutional-quality reports.
        </p>
        <div className="flex w-full flex-col items-stretch justify-center gap-3 pt-2 sm:w-auto sm:flex-row sm:items-center sm:gap-4">
          <Link
            href="/register"
            className="rounded-xl border border-white/10 bg-white/10 px-7 py-3 text-center text-sm font-semibold text-white backdrop-blur-lg transition hover:bg-white/20"
          >
            Get Started
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-white/10 bg-white/[0.03] px-7 py-3 text-center text-sm font-semibold text-white/70 backdrop-blur-lg transition hover:bg-white/10"
          >
            Sign In
          </Link>
        </div>
      </section>

      <section className="mt-20 grid w-full max-w-4xl gap-6 sm:mt-32 sm:grid-cols-2 lg:grid-cols-3">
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

      <footer className="mt-16 sm:mt-24">
        <a
          href="https://github.com/anomalyco/MacroWorth"
          className="text-xs text-white/30 transition hover:text-white/60"
        >
          GitHub
        </a>
      </footer>
    </div>
  );
}
