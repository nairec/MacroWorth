"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { logout, type User } from "@/lib/auth";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadUser() {
      try {
        const response = await fetch("/api/auth/me");
        const data = await response.json();

        if (!response.ok) {
          if (!cancelled) {
            setError(data.error ?? "Could not load profile");
          }
          return;
        }

        if (!cancelled) {
          setUser(data.user);
        }
      } catch {
        if (!cancelled) {
          setError("Failed to connect to the server");
        }
      }
    }

    void loadUser();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      router.push("/login");
      router.refresh();
    } catch {
      setError("Failed to sign out");
      setIsLoggingOut(false);
    }
  }

  return (
    <section className="min-w-0 max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Profile</h1>
        <p className="text-sm text-white/40">
          Manage your account settings, API keys, and preferences
        </p>
      </div>

      {error ? (
        <p className="text-sm text-red-300/90" role="alert">
          {error}
        </p>
      ) : null}

      <div className="space-y-4 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 backdrop-blur-xl">
        <h2 className="text-sm font-semibold text-white/70">Account</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-white/40">
              Full name
            </label>
            <input
              type="text"
              readOnly
              value={user?.full_name ?? ""}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-white/40">
              Email
            </label>
            <input
              type="email"
              readOnly
              value={user?.email ?? ""}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg"
            />
          </div>
        </div>
        {user?.created_at ? (
          <p className="text-xs text-white/30">
            Member since {new Date(user.created_at).toLocaleDateString()}
          </p>
        ) : null}
      </div>

      <div className="space-y-4 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 backdrop-blur-xl">
        <h2 className="text-sm font-semibold text-white/70">API Keys</h2>
        <p className="text-xs text-white/30">
          Configure your own LLM API keys for cloud inference.
        </p>
        <div>
          <label className="mb-1 block text-xs font-medium text-white/40">
            Groq API Key
          </label>
          <input
            type="password"
            placeholder="gsk_..."
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-white/40">
            Groq Model
          </label>
          <input
            type="text"
            defaultValue="llama-3.3-70b-versatile"
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-white/40">
            LlamaCloud API Key
          </label>
          <input
            type="password"
            placeholder="Enter your key"
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
          />
        </div>
        <button className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-lg transition hover:bg-white/20">
          Save Keys
        </button>
      </div>

      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 backdrop-blur-xl">
        <h2 className="text-sm font-semibold text-white/70">Session</h2>
        <p className="mt-1 text-xs text-white/30">
          Sign out of your account on this device.
        </p>
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut}
          className="mt-4 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-300/90 backdrop-blur-lg transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoggingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </section>
  );
}
