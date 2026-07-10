import Link from "next/link";
import type { ReactNode } from "react";

import AuthVisualPanel from "./_components/auth-visual-panel";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full bg-cyan-500/20 blur-[150px]" />
        <div className="absolute -right-40 -bottom-40 h-[600px] w-[600px] rounded-full bg-purple-500/20 blur-[150px]" />
        <div className="absolute left-1/3 top-1/2 h-[400px] w-[400px] -translate-y-1/2 rounded-full bg-pink-500/10 blur-[100px]" />
      </div>

      <div className="relative z-10 grid min-h-dvh lg:grid-cols-2">
        <div className="flex flex-col justify-center px-5 py-10 sm:px-8 sm:py-12 lg:px-12 xl:px-16">
          <Link
            href="/"
            className="mb-8 inline-flex w-fit text-lg font-semibold text-white/90 transition hover:text-white"
          >
            MacroWorth
          </Link>
          <div className="mx-auto w-full max-w-md lg:mx-0">{children}</div>
        </div>

        <AuthVisualPanel />
      </div>
    </div>
  );
}
