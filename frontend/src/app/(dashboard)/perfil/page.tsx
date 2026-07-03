"use client";

import { useEffect, useState } from "react";

import type { User } from "@/lib/auth";

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          Configure your own LLM API keys for self-hosted inference.
        </p>
        <div>
          <label className="mb-1 block text-xs font-medium text-white/40">
            Ollama Base URL
          </label>
          <input
            type="text"
            defaultValue="http://localhost:11434/v1"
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
    </section>
  );
}
