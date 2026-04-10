import { useAuth, AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import LoginPage from "@/components/auth/LoginPage";
import AppLayout from "@/components/layout/AppLayout";
import UserChatView from "@/components/user/UserChatView";

function AppContent() {
  const { role, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-pulse text-muted-foreground">Loading…</div></div>;
  if (!role) return <LoginPage />;
  if (role === "user") return <UserChatView />;
  return <AppLayout />;
}

export default function Index() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}
