export default function DashboardHomePage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Dashboard</h1>
        <p className="text-sm text-white/40">
          Recent activity, market overview, and saved analyses
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Analyzed Funds", value: "0" },
          { label: "Comparisons", value: "0" },
          { label: "Reports Generated", value: "0" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5 backdrop-blur-xl"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-white/30">
              {stat.label}
            </p>
            <p className="mt-1 text-3xl font-bold text-white">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 backdrop-blur-xl">
        <p className="py-12 text-center text-sm text-white/30">
          Start by analyzing a fund or stock to see activity here.
        </p>
      </div>
    </section>
  );
}
