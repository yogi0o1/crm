import React, { useState } from "react";
import { useNavigate, Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { formatApiErrorDetail } from "../lib/format";
import { toast } from "sonner";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@nexcrm.com");
  const [password, setPassword] = useState("admin123");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (user) return <Navigate to="/" replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success("Welcome back");
      navigate("/", { replace: true });
    } catch (e) {
      const msg = formatApiErrorDetail(e?.response?.data?.detail) || e.message;
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between p-10 bg-foreground text-background relative overflow-hidden">
        <div className="absolute inset-0 grid-bg opacity-10" />
        <div className="relative">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-background text-foreground flex items-center justify-center font-display font-bold">C</div>
            <span className="font-display text-lg font-semibold">Cvengine CRM</span>
          </div>
        </div>
        <div className="relative space-y-6 max-w-lg">
          <div className="overline" style={{ color: "rgba(255,255,255,0.6)" }}>Operating system for revenue teams</div>
          <h2 className="text-4xl xl:text-5xl font-display font-semibold tracking-tight leading-[1.05]">
            Pipelines, people, and progress — in one stark, focused workspace.
          </h2>
          <p className="text-base opacity-70">
            Track customers, qualify leads, close deals, and hit follow-ups without ever leaving the grid.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10">
            <div>
              <div className="text-2xl font-display font-semibold">12k+</div>
              <div className="overline opacity-60">Deals tracked</div>
            </div>
            <div>
              <div className="text-2xl font-display font-semibold">$48M</div>
              <div className="overline opacity-60">Pipeline</div>
            </div>
            <div>
              <div className="text-2xl font-display font-semibold">99.9%</div>
              <div className="overline opacity-60">Uptime</div>
            </div>
          </div>
        </div>
        <div className="relative overline opacity-60">© Cvengine CRM</div>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12 bg-background">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="h-8 w-8 bg-foreground text-background flex items-center justify-center font-display font-bold">C</div>
            <span className="font-display text-lg font-semibold">Cvengine CRM</span>
          </div>

          <div className="overline mb-2">Sign in</div>
          <h1 className="text-3xl sm:text-4xl font-display font-semibold tracking-tight mb-8">
            Welcome back.
          </h1>

          <form onSubmit={onSubmit} className="space-y-4" data-testid="login-form">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                data-testid="login-email-input"
                className="rounded-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                data-testid="login-password-input"
                className="rounded-none"
              />
            </div>

            {error && (
              <div className="text-sm text-destructive border border-destructive/40 bg-destructive/5 p-3" data-testid="login-error">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting}
              data-testid="login-submit-button"
              className="w-full rounded-none h-11 font-medium"
            >
              {submitting ? "Signing in…" : "Sign in →"}
            </Button>
          </form>

          <div className="mt-8 pt-6 border-t border-border text-sm text-muted-foreground">
            New here?{" "}
            <Link to="/register" className="text-foreground underline underline-offset-4 hover:no-underline" data-testid="register-link">
              Create an account
            </Link>
          </div>

          <div className="mt-8 border border-border p-4 space-y-1.5 text-xs">
            <div className="overline mb-2">Demo credentials</div>
            <div className="font-mono">admin@nexcrm.com / admin123</div>
            <div className="font-mono">sales@nexcrm.com / sales123</div>
            <div className="font-mono">support@nexcrm.com / support123</div>
          </div>
        </div>
      </div>
    </div>
  );
}
