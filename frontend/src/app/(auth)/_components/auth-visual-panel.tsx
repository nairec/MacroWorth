"use client";

import { usePathname } from "next/navigation";

const PANEL_COPY = {
  login: {
    eyebrow: "Portfolio intelligence",
    title: "Pick up where you left off",
    description:
      "Your watchlist, analysis history, and AI reports, synced and ready.",
  },
  register: {
    eyebrow: "Get started free",
    title: "Research like an institution",
    description:
      "Stocks, ETFs, comparisons, and narrative reports powered by AI.",
  },
} as const;

const METRICS = [
  { label: "NVDA", value: "+22.7%" },
  { label: "P/E", value: "29.95" },
  { label: "Mkt cap", value: "$4.74T" },
];

function Sparkline() {
  return (
    <svg
      viewBox="0 0 320 48"
      className="h-full w-full"
      aria-hidden
      preserveAspectRatio="none"
    >
      <path
        d="M0 36 L40 32 L80 28 L120 26 L160 22 L200 18 L240 14 L280 10 L320 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-white/25"
      />
    </svg>
  );
}

export default function AuthVisualPanel() {
  const pathname = usePathname();
  const copy =
    pathname === "/register" ? PANEL_COPY.register : PANEL_COPY.login;

  return (
    <div className="relative flex min-h-[280px] flex-col justify-between overflow-hidden border-t border-white/[0.06] bg-white/[0.02] p-6 sm:min-h-[320px] sm:p-8 lg:min-h-dvh lg:border-t-0 lg:border-l lg:p-10 xl:p-14">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-20 top-10 h-56 w-56 rounded-full bg-cyan-500/10 blur-[80px]" />
        <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full bg-purple-500/10 blur-[90px]" />
      </div>

      <div className="relative z-10 space-y-4">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/35">
          {copy.eyebrow}
        </p>
        <h2 className="max-w-md text-2xl font-semibold tracking-tight text-white/90 sm:text-3xl xl:text-4xl">
          {copy.title}
        </h2>
        <p className="max-w-sm text-sm leading-relaxed text-white/45 sm:text-base">
          {copy.description}
        </p>
      </div>

      <div className="relative z-10 mt-8 lg:mt-0">
        <div className="border-t border-white/[0.08] pt-5">
          <div className="mb-4 flex items-baseline justify-between gap-4 text-[11px] text-white/35">
            <span>3Y return</span>
            <span className="tabular-nums text-white/50">+360%</span>
          </div>
          <div className="h-10 sm:h-12">
            <Sparkline />
          </div>
        </div>

        <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/[0.06] pt-5 text-[11px] sm:gap-x-8 sm:text-xs">
          {METRICS.map((metric) => (
            <div key={metric.label} className="flex items-baseline gap-2">
              <dt className="text-white/30">{metric.label}</dt>
              <dd className="font-medium tabular-nums text-white/55">{metric.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
