import { requireAuth } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/LogoutButton";
import { DashboardData } from "@/components/dashboard/DashboardData";

export default async function DashboardPage() {
  const { user } = await requireAuth();

  return (
    <div className="min-h-screen space-y-8 bg-background p-8 text-foreground">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Platform Command Center
        </h1>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface/80 px-4 py-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 font-bold text-primary">
              {user.email?.charAt(0).toUpperCase()}
            </div>
            <div className="text-sm">
              <div className="font-medium leading-none text-foreground">
                {user.user_metadata?.full_name || "Operator"}
              </div>
              <div className="mt-1 text-xs text-foreground-secondary">{user.email}</div>
            </div>
          </div>
          <LogoutButton />
        </div>
      </div>

      <DashboardData />
    </div>
  );
}
