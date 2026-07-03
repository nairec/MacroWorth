import Link from "next/link";

import NavLinks from "./nav-links";

export default function Sidebar() {
  return (
    <aside className="hidden w-[var(--width-sidebar,15rem)] shrink-0 flex-col border-r border-white/[0.06] bg-white/[0.02] backdrop-blur-xl lg:flex">
      <div className="flex h-14 items-center border-b border-white/[0.06] px-5">
        <Link href="/dashboard" className="text-lg font-bold text-white/90">
          MacroWorth
        </Link>
      </div>
      <NavLinks />
      <div className="border-t border-white/[0.06] px-5 py-3">
        <span className="text-xs text-white/30">MacroWorth v0.1.0</span>
      </div>
    </aside>
  );
}
