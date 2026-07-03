import Link from "next/link";
import type { ReactNode } from "react";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full bg-cyan-500/20 blur-[150px]" />
        <div className="absolute -right-40 -bottom-40 h-[600px] w-[600px] rounded-full bg-purple-500/20 blur-[150px]" />
        <div className="absolute top-1/3 right-1/4 h-[300px] w-[300px] rounded-full bg-pink-500/10 blur-[100px]" />
      </div>

      <div className="relative z-10">
        <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Link href="/" className="text-lg font-semibold text-white/90">
            MacroWorth
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/login"
              className="text-sm text-white/60 transition hover:text-white/90"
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
        <main className="mx-auto max-w-7xl px-4 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
