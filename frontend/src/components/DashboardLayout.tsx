import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  User, Calendar, BookOpen, Briefcase, FileText,
  MessageSquare, Bell, Building2, LogOut, Menu, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocationTracker } from "./LocationTracker";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "./LanguageSwitcher";

const pharmacistLinks = [
  { to: "/dashboard", label: "nav.profile", icon: User },
  { to: "/dashboard/courses", label: "nav.courses", icon: BookOpen },
  { to: "/dashboard/shifts", label: "nav.shifts", icon: Briefcase },
  { to: "/dashboard/applications", label: "nav.applications", icon: FileText },
  { to: "/dashboard/messages", label: "nav.messages", icon: MessageSquare },
  { to: "/dashboard/notifications", label: "nav.notifications", icon: Bell },
];

const adminLinks = [
  { to: "/admin/dashboard", label: "nav.dashboard", icon: User },
  { to: "/admin/users", label: "nav.users", icon: Building2 },
  { to: "/admin/pharmacists", label: "nav.pharmacists", icon: User },
  { to: "/admin/shifts", label: "nav.shifts", icon: Briefcase },
  { to: "/admin/applications", label: "nav.activity", icon: FileText },
  { to: "/admin/licenses", label: "nav.licenses", icon: FileText },
];

const ownerLinks = [
  { to: "/dashboard", label: "nav.my_pharmacy", icon: Building2 },
  { to: "/dashboard/shifts", label: "nav.shifts", icon: Briefcase },
  { to: "/dashboard/messages", label: "nav.messages", icon: MessageSquare },
  { to: "/dashboard/notifications", label: "nav.notifications", icon: Bell },
];

import logo from "@/assets/logo.png";

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const role = user?.role?.toLowerCase();
  const links = role === "admin" ? adminLinks : role === "owner" ? ownerLinks : pharmacistLinks;

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen bg-background">
      <LocationTracker />
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/20 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transform transition-transform md:translate-x-0 md:static md:z-auto ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between p-4 border-b border-border">
          <Link to="/dashboard" className="flex items-center gap-2">
            <img src={logo} className="h-9 w-9 rounded-xl object-contain" alt="PharmaShift Logo" />
            <span className="font-semibold text-foreground text-lg">PharmaShift</span>
          </Link>
          <button className="md:hidden text-muted-foreground" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {links.map((link) => {
            const isActive = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <link.icon size={18} />
                {t(link.label)}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border">
          <div className="px-3 py-2 mb-2">
            <p className="text-sm font-medium text-foreground truncate">{user?.fullName}</p>
            <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground w-full transition-colors"
          >
            <LogOut size={18} />
            {t('nav.logout')}
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card md:px-6">
          <button className="md:hidden text-muted-foreground" onClick={() => setSidebarOpen(true)}>
            <Menu size={20} />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-4">
            <LanguageSwitcher />
            <span className="text-sm text-muted-foreground hidden sm:inline-block">{user?.fullName}</span>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
