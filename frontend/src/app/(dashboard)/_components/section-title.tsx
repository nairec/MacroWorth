import type { ReactNode } from "react";

interface SectionTitleProps {
  children: ReactNode;
  className?: string;
}

export default function SectionTitle({ children, className = "" }: SectionTitleProps) {
  return (
    <h3
      className={`text-[11px] font-medium uppercase tracking-widest text-white/40 ${className}`.trim()}
    >
      {children}
    </h3>
  );
}
