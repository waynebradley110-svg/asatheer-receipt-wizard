import { useTranslation } from "@/i18n/LanguageProvider";
import { translate as uiText } from "@/i18n/translate";
import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { supabase } from "@/integrations/supabase/client";
import { ThemeToggle } from "@/components/ThemeToggle";
import { RealtimeAttendanceNotifier } from "@/components/RealtimeAttendanceNotifier";
import { LanguageToggle } from "@/i18n/LanguageToggle";

export function DashboardLayout() {
  const { t: uiText } = useTranslation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">{uiText("Loading...")}</p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="min-w-0 flex-1 flex flex-col">
          <header className="h-14 border-b flex items-center justify-between px-4 sticky top-0 bg-background z-10">
            <SidebarTrigger />
            <div className="flex items-center gap-2"><LanguageToggle /><ThemeToggle /></div>
          </header>
          <main className="flex-1 p-6 overflow-auto">
            <RealtimeAttendanceNotifier />
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}