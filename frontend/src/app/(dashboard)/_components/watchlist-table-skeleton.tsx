import { DashboardPanel } from "@/app/(dashboard)/_components/dashboard-panel";

type WatchlistTableSkeletonProps = {
  rows?: number;
  compact?: boolean;
};

export default function WatchlistTableSkeleton({
  rows = 6,
  compact = false,
}: WatchlistTableSkeletonProps) {
  if (compact) {
    return (
      <DashboardPanel flush compact className="overflow-hidden">
        <ul className="divide-y divide-white/[0.05]">
          {Array.from({ length: rows }).map((_, index) => (
            <li key={index} className="flex items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-3.5 w-12 animate-pulse rounded bg-white/10" />
                <div className="h-3 w-24 animate-pulse rounded bg-white/[0.06]" />
              </div>
              <div className="h-7 w-14 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-4 w-4 animate-pulse rounded bg-white/[0.06]" />
            </li>
          ))}
        </ul>
      </DashboardPanel>
    );
  }

  return (
    <DashboardPanel flush className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.15em] text-white/35">
            <tr>
              <th className="px-6 py-4 font-medium sm:px-8">Symbol</th>
              <th className="px-6 py-4 font-medium sm:px-8">Name</th>
              <th className="px-6 py-4 font-medium sm:px-8">Price</th>
              <th className="px-6 py-4 font-medium sm:px-8">Today</th>
              <th className="px-6 py-4 font-medium sm:px-8">5D</th>
              <th className="px-6 py-4 font-medium sm:px-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {Array.from({ length: rows }).map((_, index) => (
              <tr key={index}>
                <td className="px-6 py-5 sm:px-8">
                  <div className="h-4 w-14 animate-pulse bg-white/10" />
                  <div className="mt-2 h-3 w-10 animate-pulse bg-white/[0.06]" />
                </td>
                <td className="px-6 py-5 sm:px-8">
                  <div className="h-4 w-32 animate-pulse bg-white/10" />
                </td>
                <td className="px-6 py-5 sm:px-8">
                  <div className="h-4 w-16 animate-pulse bg-white/10" />
                </td>
                <td className="px-6 py-5 sm:px-8">
                  <div className="h-4 w-12 animate-pulse bg-white/10" />
                </td>
                <td className="px-6 py-5 sm:px-8">
                  <div className="h-10 w-24 animate-pulse bg-white/[0.06]" />
                </td>
                <td className="px-6 py-5 sm:px-8">
                  <div className="ml-auto h-7 w-28 animate-pulse bg-white/[0.06]" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardPanel>
  );
}
