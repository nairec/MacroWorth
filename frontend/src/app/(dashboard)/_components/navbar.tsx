export default function Navbar() {
  return (
    <header className="flex h-14 items-center justify-end gap-4 border-b border-white/[0.06] bg-white/[0.02] px-6 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <span className="text-sm text-white/40">jdoe@example.com</span>
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-sm font-medium text-white/70">
          JD
        </div>
      </div>
    </header>
  );
}
