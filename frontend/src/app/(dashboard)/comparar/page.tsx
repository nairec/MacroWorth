export default function ComparePage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Compare</h1>
        <p className="text-sm text-white/40">
          Select two or more assets to compare side by side
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {["Asset A", "Asset B"].map((asset) => (
          <div
            key={asset}
            className="space-y-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-5 backdrop-blur-xl"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-white/30">
              {asset}
            </p>
            <input
              type="text"
              placeholder="ISIN, ticker or name"
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
            />
          </div>
        ))}
      </div>
      <button className="rounded-xl border border-white/10 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-lg transition hover:bg-white/20">
        Compare
      </button>
      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] px-6 py-12 text-center text-sm text-white/30 backdrop-blur-xl">
        Comparison results will appear here.
      </div>
    </section>
  );
}
