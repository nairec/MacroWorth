"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/historial", label: "History" },
  { href: "/analizar/fondo", label: "Analyze Fund" },
  { href: "/analizar/accion", label: "Analyze Stock" },
  { href: "/comparar", label: "Compare" },
  { href: "/perfil", label: "Profile" },
] as const;

interface NavLinksProps {
  onNavigate?: () => void;
}

export default function NavLinks({ onNavigate }: NavLinksProps) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {NAV_LINKS.map((link) => {
        const active = pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition ${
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
  );
}
