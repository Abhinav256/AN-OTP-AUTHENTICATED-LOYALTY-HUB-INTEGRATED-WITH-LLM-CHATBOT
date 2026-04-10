import { useState, createContext, useContext, type ReactNode } from "react";

export type LoginRole = "admin" | "user";

interface AuthCtx {
  role: LoginRole | null;
  mobile: string | null;
  loading: boolean;
  loginAdmin: (username: string, password: string) => string | null;
  loginUser: (mobile: string, otp: string) => string | null;
  signOut: () => void;
}

const AuthContext = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [role, setRole] = useState<LoginRole | null>(() => {
    return (sessionStorage.getItem("auth-role") as LoginRole | null);
  });
  const [mobile, setMobile] = useState<string | null>(() => sessionStorage.getItem("auth-mobile"));

  const loginAdmin = (username: string, password: string): string | null => {
    if (username === "admin" && password === "admin") {
      setRole("admin");
      sessionStorage.setItem("auth-role", "admin");
      return null;
    }
    return "Invalid admin credentials";
  };

  const loginUser = (mob: string, otp: string): string | null => {
    if (mob.length < 10) return "Enter valid mobile number";
    if (otp !== "654321") return "Invalid OTP";
    setRole("user");
    setMobile(mob);
    sessionStorage.setItem("auth-role", "user");
    sessionStorage.setItem("auth-mobile", mob);
    return null;
  };

  const signOut = () => {
    setRole(null);
    setMobile(null);
    sessionStorage.removeItem("auth-role");
    sessionStorage.removeItem("auth-mobile");
  };

  return (
    <AuthContext.Provider value={{ role, mobile, loading: false, loginAdmin, loginUser, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
