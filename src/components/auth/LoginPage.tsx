import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Pill, Shield, User, ArrowLeft, Send } from "lucide-react";
import { toast } from "sonner";
import ThemeSwitcher from "@/components/ThemeSwitcher";

export default function LoginPage() {
  const { loginAdmin, loginUser } = useAuth();
  const [mode, setMode] = useState<"select" | "admin" | "user">("select");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const err = loginAdmin(username, password);
    setLoading(false);
    if (err) toast.error(err);
  };

  const sendOtp = async () => {
    if (mobile.length < 10) return toast.error("Enter valid mobile number");
    // Log SMS
    await supabase.from("sms_logs").insert({
      mobile,
      service: "otp_login",
      status: "sent",
      message: `OTP sent for login`,
    });
    setOtpSent(true);
    toast.success("OTP sent to " + mobile);
  };

  const handleUser = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const err = loginUser(mobile, otp);
    setLoading(false);
    if (err) toast.error(err);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative">
      <div className="absolute top-4 right-4">
        <ThemeSwitcher compact />
      </div>

      {mode === "select" && (
        <div className="w-full max-w-md space-y-4 animate-fade-in">
          <div className="text-center space-y-3 mb-8">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/25">
              <Pill className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Pharmacy OS</h1>
            <p className="text-sm text-muted-foreground">Choose how you'd like to continue</p>
          </div>

          <Card className="glass-card cursor-pointer hover:shadow-md transition-all group" onClick={() => setMode("admin")}>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-foreground">Admin Login</p>
                <p className="text-xs text-muted-foreground">Full pharmacy management access</p>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card cursor-pointer hover:shadow-md transition-all group" onClick={() => setMode("user")}>
            <CardContent className="flex items-center gap-4 p-5">
              <div className="w-12 h-12 rounded-xl bg-accent flex items-center justify-center group-hover:bg-accent/80 transition-colors">
                <User className="h-6 w-6 text-accent-foreground" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-foreground">Customer Login</p>
                <p className="text-xs text-muted-foreground">Check points, history & chat with Medibot</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {mode === "admin" && (
        <Card className="w-full max-w-md glass-card animate-fade-in">
          <CardHeader className="text-center space-y-3 pb-2">
            <button onClick={() => setMode("select")} className="absolute left-5 top-5 text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="mx-auto w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
              <Shield className="h-6 w-6 text-primary-foreground" />
            </div>
            <CardTitle className="text-xl font-bold">Admin Login</CardTitle>
            <CardDescription>Enter your admin credentials</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdmin} className="space-y-3">
              <Input placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} required className="h-11" />
              <Input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required className="h-11" />
              <Button type="submit" className="w-full h-11 font-semibold" disabled={loading}>
                {loading ? "Please wait…" : "Sign In"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {mode === "user" && (
        <Card className="w-full max-w-md glass-card animate-fade-in">
          <CardHeader className="text-center space-y-3 pb-2">
            <button onClick={() => { setMode("select"); setOtpSent(false); setOtp(""); }} className="absolute left-5 top-5 text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="mx-auto w-12 h-12 rounded-xl bg-accent flex items-center justify-center">
              <User className="h-6 w-6 text-accent-foreground" />
            </div>
            <CardTitle className="text-xl font-bold">Customer Login</CardTitle>
            <CardDescription>{otpSent ? "Enter the OTP sent to your phone" : "Enter your mobile number"}</CardDescription>
          </CardHeader>
          <CardContent>
            {!otpSent ? (
              <div className="space-y-3">
                <Input placeholder="Mobile number" value={mobile} onChange={e => setMobile(e.target.value)} maxLength={10} className="h-11" />
                <Button className="w-full h-11 font-semibold" onClick={sendOtp}>
                  <Send className="h-4 w-4 mr-2" />Send OTP
                </Button>
              </div>
            ) : (
              <form onSubmit={handleUser} className="space-y-3">
                <div className="text-center text-sm text-muted-foreground mb-1">OTP sent to <span className="font-semibold text-foreground">{mobile}</span></div>
                <Input placeholder="Enter OTP" value={otp} onChange={e => setOtp(e.target.value)} maxLength={6} className="h-11 text-center text-lg tracking-[0.5em]" />
                <Button type="submit" className="w-full h-11 font-semibold" disabled={loading}>
                  {loading ? "Verifying…" : "Verify & Login"}
                </Button>
                <button type="button" className="w-full text-xs text-muted-foreground hover:text-primary" onClick={() => setOtpSent(false)}>Change number</button>
              </form>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
