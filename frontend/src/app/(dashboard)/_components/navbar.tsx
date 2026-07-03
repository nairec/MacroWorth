"use client";

import { useEffect, useState } from "react";

import { getUserInitials, type User } from "@/lib/auth";
import { useSidebar } from "./sidebar-context";

export default function Navbar() {
  const { toggle } = useSidebar();
  const [user, setUser] = useState<User | null>(null);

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
      <div className="ml-auto flex items-center gap-3">
        <span className="max-w-[120px] truncate text-sm text-white/40 sm:max-w-none">
          {user?.email ?? "Loading..."}
        </span>
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-medium text-white/70">
          {initials}
        </div>
      </div>
    </header>
  );
}
