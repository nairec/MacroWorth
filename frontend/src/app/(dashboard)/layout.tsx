import Navbar from "./_components/navbar";
import Sidebar from "./_components/sidebar";
import SidebarDrawer from "./_components/sidebar-drawer";
import { SidebarProvider } from "./_components/sidebar-context";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <div className="relative flex h-dvh min-h-screen overflow-hidden bg-aura-900">
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-40 -left-40 h-[500px] w-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
          <div className="absolute -right-40 -bottom-40 h-[500px] w-[500px] rounded-full bg-purple-500/10 blur-[120px]" />
          <div className="absolute -bottom-80 left-20 h-[500px] w-[500px] rounded-full bg-red-500/10 blur-[120px]" />
        </div>

        <div className="relative z-10 flex h-full min-w-0 w-full">
          <Sidebar />
          <SidebarDrawer />
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <Navbar />
            <main className="flex-1 overflow-y-auto overflow-x-hidden px-[var(--spacing-page-x,1rem)] py-[var(--spacing-page-y,1rem)] sm:px-6 sm:py-6">
              {children}
            </main>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
}
