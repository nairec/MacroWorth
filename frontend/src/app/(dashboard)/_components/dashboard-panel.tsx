import type { ReactNode } from "react";

const FLOAT_CLASS =
  "rounded-2xl bg-white/[0.025] shadow-[0_16px_48px_-16px_rgba(0,0,0,0.55)]";

type DashboardPanelProps = {
  children: ReactNode;
  className?: string;
  flush?: boolean;
  compact?: boolean;
};

export function DashboardPanel({
  children,
  className = "",
  flush = false,
  compact = false,
}: DashboardPanelProps) {
  const padding = flush ? "" : compact ? "p-4" : "p-6 sm:p-8";
  return (
    <div
      className={`${FLOAT_CLASS} ${padding} ${className}`.trim()}
    >
      {children}
    </div>
  );
}

type DashboardSectionHeaderProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
};

export function DashboardSectionHeader({
  title,
  description,
  action,
  compact = false,
}: DashboardSectionHeaderProps) {
  return (
    <div className={`flex items-end justify-between gap-4 ${compact ? "mb-4" : "mb-6"}`}>
      <div>
        <h2 className="text-sm font-medium tracking-wide text-white/85">{title}</h2>
        {description ? (
          <p className="mt-1.5 text-xs leading-relaxed text-white/35">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
