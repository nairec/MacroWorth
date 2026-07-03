export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-dvh overflow-y-auto">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full bg-cyan-500/20 blur-[150px]" />
        <div className="absolute -right-40 -bottom-40 h-[600px] w-[600px] rounded-full bg-purple-500/20 blur-[150px]" />
        <div className="absolute left-1/2 top-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-pink-500/10 blur-[100px]" />
      </div>

      <div className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
