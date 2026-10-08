import { requireAuth } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/LogoutButton";
import { DashboardData } from "@/components/dashboard/DashboardData";

export default async function DashboardPage() {
  const { user } = await requireAuth();

  return (
    <div className="min-h-screen space-y-8 bg-slate-950 p-8 text-slate-100">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Platform Command Center
        </h1>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-500/20 font-bold text-indigo-400">
              {user.email?.charAt(0).toUpperCase()}
            </div>
            <div className="text-sm">
              <div className="font-medium leading-none text-white">
                {user.user_metadata?.full_name || "Operator"}
              </div>
              <div className="mt-1 text-xs text-slate-400">{user.email}</div>
            </div>
          </div>
          <LogoutButton />
        </div>
      </div>

      <DashboardData />
    </div>
  );
}
