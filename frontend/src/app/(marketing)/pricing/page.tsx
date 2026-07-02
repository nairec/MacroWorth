import Link from "next/link";

const tiers = [
  {
    name: "Free",
    price: "$0",
    desc: "Self-host with your own LLM keys.",
    features: ["Unlimited local analysis", "Community support", "Open source"],
    accent: "border-cyan-500/20",
  },
  {
    name: "Pro",
    price: "$29",
    desc: "Cloud-hosted with managed AI inference.",
    features: [
      "All Free features",
      "Managed AI inference",
      "Priority support",
      "API access",
    ],
    accent: "border-purple-500/20",
    popular: true,
  },
  {
    name: "Enterprise",
    price: "$99",
    desc: "Dedicated infrastructure and custom models.",
    features: [
      "All Pro features",
      "Dedicated inference",
      "Custom fine-tuning",
      "SLA",
      "On-prem available",
    ],
    accent: "border-pink-500/20",
  },
];

export default function PricingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/3 h-[500px] w-[500px] rounded-full bg-purple-500/15 blur-[120px]" />
        <div className="absolute -bottom-40 right-1/3 h-[500px] w-[500px] rounded-full bg-cyan-500/15 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 pb-32 pt-20">
        <Link
          href="/"
          className="mb-12 inline-block text-sm text-white/40 transition hover:text-white/70"
        >
          &larr; Back home
        </Link>

        <div className="mb-16 text-center">
          <h1 className="text-4xl font-bold text-white">Credits &amp; Plans</h1>
          <p className="mt-3 text-white/50">
            MacroWorth is open-source and free to self-host. Cloud credits for
            AI analysis will be available soon.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-2xl border bg-white/[0.03] p-8 backdrop-blur-xl transition hover:bg-white/[0.06] ${
                tier.accent
              } ${tier.popular ? "ring-1 ring-white/10" : ""}`}
            >
              <h2 className="text-lg font-semibold text-white/90">
                {tier.name}
              </h2>
              <p className="mt-1 text-3xl font-bold text-white">
                {tier.price}
                <span className="text-sm font-normal text-white/40">/mo</span>
              </p>
              <p className="mt-3 text-sm text-white/40">{tier.desc}</p>
              <ul className="mt-6 space-y-3">
                {tier.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-center gap-2 text-sm text-white/60"
                  >
                    <span className="text-cyan-400/80">{`>`}</span> {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
