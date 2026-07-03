"use client";

import Link from "next/link";

import NavLinks from "./nav-links";
import { useSidebar } from "./sidebar-context";

export default function SidebarDrawer() {
  const { open, close } = useSidebar();

  return (
    <div
      className={`fixed inset-0 z-40 lg:hidden ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="Close navigation menu"
        onClick={close}
        className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      <aside
        className={`absolute inset-y-0 left-0 flex w-[var(--width-sidebar,15rem)] flex-col border-r border-white/[0.06] bg-aura-900/95 backdrop-blur-xl transition-transform duration-300 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        <div className="flex h-14 items-center justify-between border-b border-white/[0.06] px-5">
          <Link href="/dashboard" className="text-lg font-bold text-white/90" onClick={close}>
            MacroWorth
          </Link>
          <button
            type="button"
            onClick={close}
            aria-label="Close menu"
            className="cursor-pointer rounded-lg p-2 text-white/50 transition hover:bg-white/5 hover:text-white/80"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <NavLinks onNavigate={close} />
        <div className="border-t border-white/[0.06] px-5 py-3">
          <span className="text-xs text-white/30">MacroWorth v0.1.0</span>
        </div>
      </aside>
    </div>
  );
}
