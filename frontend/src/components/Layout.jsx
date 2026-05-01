import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, Sun, Moon } from "lucide-react";
import Sidebar from "./Sidebar";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { Toaster } from "../components/ui/sonner";

export default function Layout({ children, title, subtitle, actions }) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar />

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-foreground/40" />
          <div
            className="absolute left-0 top-0 h-full w-64 bg-card border-r border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-border">
              <span className="font-display font-semibold">Cvengine CRM</span>
              <button onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <Sidebar />
          </div>
        </div>
      )}

      <main className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
          <div className="flex items-center gap-3 px-4 md:px-8 py-4">
            <button
              className="md:hidden p-2 -ml-2"
              onClick={() => setOpen(true)}
              data-testid="mobile-menu-button"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex-1 min-w-0">
              {title && (
                <h1 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight" data-testid="page-title">
                  {title}
                </h1>
              )}
              {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2">
              {actions}
              <button
                onClick={toggle}
                className="md:hidden p-2 border border-border"
                aria-label="Toggle theme"
                data-testid="mobile-theme-toggle"
              >
                {theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>
              <button
                onClick={async () => { await logout(); navigate("/login"); }}
                className="md:hidden p-2 border border-border"
                aria-label="Logout"
                data-testid="mobile-logout-button"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 px-4 md:px-8 py-6 md:py-8">{children}</div>
      </main>

      <Toaster richColors position="top-right" />
    </div>
  );
}
