import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { setToken, clearToken } from "@/lib/api";

// 🔹 Strong role typing
type Role = "pharmacist" | "owner" | "admin";

interface User {
  token: string;
  role: Role;
  userId: number;
  fullName: string;
}

interface AuthContextType {
  user: User | null;
  login: (
    token: string,
    role: Role,
    userId: number,
    fullName: string,
    refreshToken?: string
  ) => void;
  logout: () => void;
  isAuthenticated: boolean;
  // Auth state is loaded synchronously from localStorage so isLoading is
  // always false. The field is exposed to satisfy route guards in App.tsx.
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

// 🔹 Optional (useful later for extracting claims)
function parseJwt(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // ✅ Proper initialization from localStorage
  const [user, setUser] = useState<User | null>(() => {
    try {
      const token = localStorage.getItem("pharmashift_token");
      const role = localStorage.getItem("pharmashift_role") as Role | null;
      const userId = localStorage.getItem("pharmashift_userId");
      const fullName = localStorage.getItem("pharmashift_fullName");

      if (token && role && userId && fullName) {
        return { token, role, userId: Number(userId), fullName };
      }
    } catch (e) {
      console.error("Failed to load auth from localStorage", e);
    }
    return null;
  });

  // ✅ Restore token to API on app load
  useEffect(() => {
    if (user?.token) {
      setToken(user.token);
    }
  }, [user]);

  // ✅ Login
  const login = useCallback(
    (token: string, role: Role, userId: number, fullName: string, refreshToken?: string) => {
      try {
        setToken(token);
        localStorage.setItem("pharmashift_token", token);
        localStorage.setItem("pharmashift_role", role);
        localStorage.setItem("pharmashift_userId", String(userId));
        localStorage.setItem("pharmashift_fullName", fullName);
        if (refreshToken) {
          localStorage.setItem("pharmashift_refresh", refreshToken);
        }
      } catch (e) {
        console.error("Failed to save auth to localStorage", e);
      }
      setUser({ token, role, userId, fullName });
    },
    []
  );

  // ✅ Logout (clean everything)
  const logout = useCallback(() => {
    clearToken();
    localStorage.removeItem("pharmashift_token");
    localStorage.removeItem("pharmashift_role");
    localStorage.removeItem("pharmashift_userId");
    localStorage.removeItem("pharmashift_fullName");
    localStorage.removeItem("pharmashift_refresh");
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        isAuthenticated: !!user,
        isLoading: false,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// ✅ Hook
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}