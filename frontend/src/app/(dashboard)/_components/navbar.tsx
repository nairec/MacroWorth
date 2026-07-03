"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { getUserInitials, logout, type User } from "@/lib/auth";
import { useSidebar } from "./sidebar-context";

export default function Navbar() {
  const router = useRouter();
  const { toggle } = useSidebar();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadUser() {
      try {
        const response = await fetch("/api/auth/me");
        if (!response.ok) {
          return;
        }
        const data = await response.json();
        if (!cancelled) {
          setUser(data.user);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      }
    }

    void loadUser();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      router.push("/login");
      router.refresh();
    } catch {
      setIsLoggingOut(false);
    }
  }

  const initials = user ? getUserInitials(user.full_name) : "?";

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] bg-white/[0.02] px-4 backdrop-blur-xl sm:px-6">
      <button
        type="button"
        onClick={toggle}
        aria-label="Open navigation menu"
        className="cursor-pointer rounded-lg p-2 text-white/60 transition hover:bg-white/5 hover:text-white/90 lg:hidden"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
        </svg>
      </button>
      <div className="relative ml-auto flex items-center gap-3" ref={menuRef}>
        <span className="max-w-[120px] truncate text-sm text-white/40 sm:max-w-none">
          {user?.email ?? "Loading..."}
        </span>
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Open profile menu"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-sm font-medium text-white/70 transition hover:bg-white/20"
        >
          {initials}
        </button>
        {menuOpen ? (
          <div
            role="menu"
            className="absolute top-full right-0 z-50 mt-2 min-w-44 overflow-hidden rounded-xl border border-white/10 bg-aura-900/95 py-1 shadow-xl backdrop-blur-xl"
          >
            <Link
              href="/perfil"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="block px-4 py-2.5 text-sm text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              Profile
            </Link>
            <button
              type="button"
              role="menuitem"
              disabled={isLoggingOut}
              onClick={() => void handleLogout()}
              className="block w-full px-4 py-2.5 text-left text-sm text-red-300/90 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
