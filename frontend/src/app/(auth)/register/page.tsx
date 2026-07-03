"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    const full_name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name, email, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Could not create account");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Failed to connect to the server");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-white/90">Create account</h1>
        <p className="mt-1 text-sm text-white/40">
          Start analyzing funds with AI-powered insights
        </p>
      </div>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-white/60"
          >
            Full name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            placeholder="Jane Doe"
            className="mt-1 block w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
          />
        </div>
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-white/60"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            className="mt-1 block w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
          />
        </div>
        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-white/60"
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            placeholder="Enter a strong password"
            className="mt-1 block w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
          />
        </div>
        {error ? (
          <p className="text-sm text-red-300/90" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-xl border border-white/10 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-lg transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Creating account..." : "Create Account"}
        </button>
      </form>
      <p className="text-center text-xs text-white/30">
        Already have an account?{" "}
        <a
          href="/login"
          className="text-white/60 underline underline-offset-4 transition hover:text-white/90"
        >
          Sign in
        </a>
      </p>
    </section>
  );
}
