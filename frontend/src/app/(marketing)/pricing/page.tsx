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
    <div className="pb-24 pt-8 sm:pb-32 sm:pt-12">
      <Link
        href="/"
        className="mb-8 inline-block text-sm text-white/40 transition hover:text-white/70 sm:mb-12"
      >
        &larr; Back home
      </Link>

      <div className="mb-12 text-center sm:mb-16">
        <h1 className="text-3xl font-bold text-white sm:text-4xl">Credits &amp; Plans</h1>
        <p className="mt-3 text-sm text-white/50 sm:text-base">
          MacroWorth is open-source and free to self-host. Cloud credits for
          AI analysis will be available soon.
        </p>
      </div>

      <div className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {tiers.map((tier) => (
          <div
            key={tier.name}
            className={`rounded-2xl border bg-white/[0.03] p-6 backdrop-blur-xl transition hover:bg-white/[0.06] sm:p-8 ${
              tier.accent
            } ${tier.popular ? "ring-1 ring-white/10" : ""}`}
          >
            <h2 className="text-lg font-semibold text-white/90">{tier.name}</h2>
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
  );
}
