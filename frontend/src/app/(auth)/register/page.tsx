export default function RegisterPage() {
  return (
    <section className="space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-white/90">Create account</h1>
        <p className="mt-1 text-sm text-white/40">
          Start analyzing funds with AI-powered insights
        </p>
      </div>
      <form className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-white/60"
          >
            Full name
          </label>
          <input
            id="name"
            type="text"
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
            type="email"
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
            type="password"
            placeholder="Enter a strong password"
            className="mt-1 block w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-xl border border-white/10 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-lg transition hover:bg-white/20"
        >
          Create Account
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
