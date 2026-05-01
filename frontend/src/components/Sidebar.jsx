import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Target,
  Briefcase,
  CheckSquare,
  UserCog,
  LogOut,
  Sun,
  Moon,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { initials } from "../lib/format";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "sales", "support"], end: true, testid: "sidebar-dashboard-link" },
  { to: "/customers", label: "Customers", icon: Users, roles: ["admin", "sales", "support"], testid: "sidebar-customers-link" },
  { to: "/leads", label: "Leads", icon: Target, roles: ["admin", "sales"], testid: "sidebar-leads-link" },
  { to: "/deals", label: "Deals", icon: Briefcase, roles: ["admin", "sales"], testid: "sidebar-deals-link" },
  { to: "/tasks", label: "Tasks", icon: CheckSquare, roles: ["admin", "sales", "support"], testid: "sidebar-tasks-link" },
  { to: "/users", label: "Team", icon: UserCog, roles: ["admin"], testid: "sidebar-users-link" },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <aside
      className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col border-r border-border bg-card"
      data-testid="app-sidebar"
    >
      <div className="px-6 py-5 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 bg-foreground text-background flex items-center justify-center font-display font-bold">C</div>
          <div>
            <div className="font-display text-lg font-semibold leading-none">Cvengine CRM</div>
            <div className="overline mt-1">Operating System</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
        <div className="overline px-3 mb-2">Workspace</div>
        <ul className="space-y-1">
          {NAV.filter((n) => n.roles.includes(user?.role)).map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                data-testid={item.testid}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 text-sm transition-colors border-l-2 ${
                    isActive
                      ? "bg-accent text-foreground border-foreground font-medium"
                      : "text-muted-foreground border-transparent hover:bg-accent hover:text-foreground"
                  }`
                }
              >
                <item.icon className="h-4 w-4" strokeWidth={1.75} />
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="border-t border-border p-3 space-y-2">
        <button
          onClick={toggle}
          data-testid="theme-toggle"
          className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-accent transition-colors"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            <span>{theme === "dark" ? "Dark" : "Light"} mode</span>
          </span>
          <span className="overline">{theme}</span>
        </button>

        <div className="flex items-center gap-3 px-3 py-2 border border-border">
          <div className="h-9 w-9 bg-foreground text-background flex items-center justify-center font-display font-semibold text-sm">
            {initials(user?.name || user?.email || "U")}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate" data-testid="sidebar-user-name">{user?.name}</div>
            <div className="overline truncate" data-testid="sidebar-user-role">{user?.role}</div>
          </div>
          <button
            onClick={onLogout}
            data-testid="logout-button"
            title="Logout"
            className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
