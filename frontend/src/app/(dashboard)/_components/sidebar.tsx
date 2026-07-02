"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/analizar/fondo", label: "Analyze Fund" },
  { href: "/analizar/accion", label: "Analyze Stock" },
  { href: "/comparar", label: "Compare" },
  { href: "/perfil", label: "Profile" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 flex-col border-r border-white/[0.06] bg-white/[0.02] backdrop-blur-xl">
      <div className="flex h-14 items-center border-b border-white/[0.06] px-5">
        <Link href="/dashboard" className="text-lg font-bold text-white/90">
          MacroWorth
        </Link>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {links.map((link) => {
          const active = pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`block rounded-xl px-3 py-2 text-sm font-medium transition ${
                active
                  ? "bg-white/10 text-white"
                  : "text-white/40 hover:bg-white/[0.04] hover:text-white/70"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/[0.06] px-5 py-3">
        <span className="text-xs text-white/30">MacroWorth v0.1.0</span>
      </div>
    </aside>
  );
}
