export default function ProfilePage() {
  return (
    <section className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white/90">Profile</h1>
        <p className="text-sm text-white/40">
          Manage your account settings, API keys, and preferences
        </p>
      </div>

      <div className="space-y-4 rounded-2xl border border-white/[0.06] bg-white/[0.03] p-6 backdrop-blur-xl">
        <h2 className="text-sm font-semibold text-white/70">Account</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-white/40">
              Full name
            </label>
            <input
              type="text"
              defaultValue="Jane Doe"
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-white/40">
              Email
            </label>
            <input
              type="email"
              defaultValue="jdoe@example.com"
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white/90 placeholder-white/30 outline-none backdrop-blur-lg transition focus:border-white/20 focus:bg-white/[0.08]"
            />
          </div>
        </div>
        <button className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur-lg transition hover:bg-white/20">
          Save
        </button>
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
